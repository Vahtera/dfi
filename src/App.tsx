import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useKeyboard, useTerminalDimensions, createRoot } from "@opentui/react";
import { createCliRenderer } from "@opentui/core";

import type { AppCategory, AppCategoryName, SettingState } from "./types";
import { SelectionState } from "./state/selection";
import { parseOptionsList, serializeOptionsList, stateToIntent } from "./parsers/options";
import { parseAppsList, serializeAppsList } from "./parsers/apps";
import { cloneDotfiles, removeDir } from "./core/fs";
import { runInstaller, terminateInstaller } from "./installer/runner";
import { MainScreen } from "./screens/MainScreen";
import { ConfirmationScreen } from "./screens/ConfirmationScreen";
import { InstallScreen } from "./screens/InstallScreen";
import * as fs from "fs";
import * as path from "path";

type Screen = "main" | "confirm" | "install" | "done" | "error";

type Ctx = {
  cloneDir: string;
  tmpDir: string;
  optionsText: string;
  appsText: string;
};

const PANEL_ORDER: Array<"settings" | AppCategoryName> = [
  "settings",
  "apps",
  "python_apps",
  "guiapps",
  "extras",
];

export function App() {
  const [screen, setScreen] = useState<Screen>("main");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [focusedPanel, setFocusedPanel] = useState<"settings" | AppCategoryName>("settings");
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [version, setVersion] = useState(0);
  const dims = useTerminalDimensions();

  const bump = useCallback(() => setVersion((v) => v + 1), []);

  const selectionRef = useRef<SelectionState>(new SelectionState());
  const loadedRef = useRef(false);
  const childRef = useRef<ReturnType<typeof runInstaller> | null>(null);
  const ctxRef = useRef<Ctx | null>(null);
  const installLinesRef = useRef<string[]>([]);

  const settingsMap = useMemo(() => selectionRef.current.getAllSettings(), [version]);
  const categoriesMap = useMemo(() => selectionRef.current.getAllCategories(), [version]);

  /** Resolve a caller-supplied dotfiles directory (--dotfiles-dir flag or DFI_DOTFILES_DIR env). */
  function resolveProvidedDotfilesDir(): string | null {
    if (process.env.DFI_DOTFILES_DIR) return process.env.DFI_DOTFILES_DIR;
    const args = process.argv.slice(2);
    for (let i = 0; i < args.length; i++) {
      if (args[i] === "--dotfiles-dir" && args[i + 1] !== undefined) return args[i + 1];
      if (args[i].startsWith("--dotfiles-dir=")) return args[i].slice("--dotfiles-dir=".length);
    }
    return null;
  }

  useKeyboard(
    (event) => {
      const { name, ctrl } = event;

      if (name === "c" && ctrl) {
        teardown();
        process.exit(0);
        return;
      }

      if (screen === "install") return;

      if (screen === "confirm") {
        if (name === "return" || name === " ") proceedToInstall();
        else if (name === "escape" || name === "b") setScreen("main");
        return;
      }

      if (screen === "done" || screen === "error") {
        if (name === "return" || name === " " || name === "q") {
          teardown();
          process.exit(0);
        }
        return;
      }

      switch (name) {
        case "tab":
          cyclePanel(event.shift);
          break;
        case "up":
          moveFocus(-1);
          break;
        case "down":
          moveFocus(1);
          break;
        case "space":
        case "return":
          toggleFocused();
          break;
        case "a":
        case "A":
          selectFocusedCategory(true);
          break;
        case "n":
        case "N":
          selectFocusedCategory(false);
          break;
        case "c":
          goToConfirm();
          break;
      }
    },
    { release: false },
  );

  useEffect(() => {
    if (loadedRef.current) return;
    loadedRef.current = true;

    const providedDir = resolveProvidedDotfilesDir();

    try {
      let cloneDir: string;
      let tmpDir: string | null = null;

      if (providedDir) {
        cloneDir = providedDir;
      } else {
        const { dir, tmpDir: t } = cloneDotfiles();
        cloneDir = dir;
        tmpDir = t;
      }

      const optionsText = fs.readFileSync(path.join(cloneDir, "options.list"), "utf8");
      const appsText = fs.readFileSync(path.join(cloneDir, "apps.list"), "utf8");

      const parsedOptions = parseOptionsList(optionsText);
      const parsedApps = parseAppsList(appsText);

      selectionRef.current.initialize(parsedOptions.settings, parsedApps.categories);
      bump();
      ctxRef.current = { cloneDir, tmpDir: tmpDir ?? "", optionsText, appsText };
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setScreen("error");
    }
  }, []);

  const cyclePanel = useCallback((shift: boolean) => {
    setFocusedPanel((p) => {
      const idx = PANEL_ORDER.indexOf(p);
      let next = shift ? idx - 1 : idx + 1;
      if (next < 0) next = PANEL_ORDER.length - 1;
      if (next >= PANEL_ORDER.length) next = 0;
      return PANEL_ORDER[next];
    });
    setFocusedIndex(0);
  }, []);

  const moveFocus = useCallback((delta: number) => {
    const max =
      focusedPanel === "settings"
        ? settingsMap.size
        : selectionRef.current.getTotalCount(focusedPanel);
    if (max === 0) return;
    setFocusedIndex((i) => {
      let next = i + delta;
      if (next < 0) next = 0;
      if (next >= max) next = max - 1;
      return next;
    });
  }, [focusedPanel, settingsMap.size]);

  const toggleFocused = useCallback(() => {
    const panel = focusedPanel;
    const idx = focusedIndex;
    if (panel === "settings") {
      const key = Array.from(settingsMap.keys())[idx];
      if (key !== undefined) {
        selectionRef.current.toggleSetting(key);
        bump();
      }
    } else {
      const entry = selectionRef.current.getCategory(panel)[idx];
      if (entry) {
        selectionRef.current.toggleApp(panel, entry.raw);
        bump();
      }
    }
  }, [focusedPanel, focusedIndex, settingsMap, bump]);

  const selectFocusedCategory = useCallback((select: boolean) => {
    if (focusedPanel === "settings") return;
    if (select) selectionRef.current.selectAll(focusedPanel);
    else selectionRef.current.selectNone(focusedPanel);
    bump();
  }, [focusedPanel, bump]);

  const goToConfirm = useCallback(() => setScreen("confirm"), []);
  const proceedToInstall = useCallback(() => {
    setScreen("install");
    runInstallFlow();
  }, []);

  const teardown = useCallback(() => {
    if (childRef.current) {
      terminateInstaller(childRef.current);
      childRef.current = null;
    }
    const ctx = ctxRef.current;
    if (ctx?.tmpDir) removeDir(ctx.tmpDir);
    if (ctx?.cloneDir) removeDir(ctx.cloneDir);
  }, []);
  const runInstallFlow = useCallback(async () => {
    const ctx = ctxRef.current;
    if (!ctx) return;

    try {
      const parsedOptions = parseOptionsList(ctx.optionsText);
      const lineIndexMap = new Map(parsedOptions.settings.map((s) => [s.key, s.lineIndex]));
      const settingsArr = selectionRef.current.settingsArray().map((s) => ({
        ...s,
        lineIndex: lineIndexMap.get(s.key) ?? -1,
      }));
      const newOptions = serializeOptionsList(ctx.optionsText, settingsArr);

      // Build AppCategory[] for serialization.
      const labelFor: Record<AppCategoryName, string> = {
        apps: "CLI applications",
        python_apps: "Python applications",
        guiapps: "GUI applications",
        extras: "Extra applications",
      };
      const cats: AppCategory[] = [];
      for (const [name, entries] of selectionRef.current.getAllCategories()) {
        cats.push({
          name: name as AppCategoryName,
          label: labelFor[name as AppCategoryName],
          entries,
        });
      }
      const newApps = serializeAppsList(ctx.appsText, cats);

      const optionsPath = path.join(ctx.cloneDir, "options.list");
      const appsPath = path.join(ctx.cloneDir, "apps.list");
      const backupOptions = optionsPath + ".dfi-bak";
      const backupApps = appsPath + ".dfi-bak";

      fs.copyFileSync(optionsPath, backupOptions);
      fs.copyFileSync(appsPath, backupApps);

      let writeFailed = false;
      try {
        fs.writeFileSync(optionsPath, newOptions, "utf8");
        fs.writeFileSync(appsPath, newApps, "utf8");
      } catch {
        writeFailed = true;
        try {
          fs.writeFileSync(optionsPath, fs.readFileSync(backupOptions, "utf8"), "utf8");
        } catch {}
        try {
          fs.writeFileSync(appsPath, fs.readFileSync(backupApps, "utf8"), "utf8");
        } catch {}
      }

      if (writeFailed) {
        setScreen("error");
        setError("Failed to write options.list or apps.list. Originals restored.");
        teardown();
        return;
      }

      await new Promise<void>((resolve) => {
        childRef.current = runInstaller(
          ctx.cloneDir,
          (line) => {
            installLinesRef.current.push(line);
            bump();
          },
          (result) => {
            childRef.current = null;
            if (result.code === 0) {
              setScreen("done");
              setMessage("Installation completed successfully.");
            } else {
              setScreen("error");
              const parts = [`Installer exited`];
              if (result.code !== null) parts.push(`with code ${result.code}`);
              if (result.signal) parts.push(`(signal ${result.signal})`);
              setError(parts.join(" ") + ".");
            }
            teardown();
            resolve();
          },
        );
      });
    } catch (err) {
      setScreen("error");
      setError(err instanceof Error ? err.message : String(err));
      teardown();
    }
  }, [teardown]);


  return (
    <box style={{ flexDirection: "column", height: "100%" }}>
      {screen === "main" && (
        <MainScreen
          dims={dims}
          settingsMap={settingsMap}
          selection={selectionRef.current}
          focusedPanel={focusedPanel}
          focusedIndex={focusedIndex}
        />
      )}
      {screen === "confirm" && (
        <ConfirmationScreen
          settingsMap={settingsMap}
          categoriesMap={categoriesMap}
          selection={selectionRef.current}
          onConfirm={proceedToInstall}
          onBack={() => setScreen("main")}
        />
      )}
      {screen === "install" && <InstallScreen lines={installLinesRef.current} />}
      {screen === "done" && (
        <DoneScreen message={message ?? "Installation completed successfully."} />
      )}
      {screen === "error" && <ErrorScreen error={error ?? "An error occurred."} />}
    </box>
    );
}

function DoneScreen({ message }: { message: string }) {
  return (
    <box style={{ flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%" }}>
      <text fg="green">{message}</text>
      <text fg="gray">Press Enter or q to exit.</text>
    </box>
  );
}

function ErrorScreen({ error }: { error: string }) {
  return (
    <box style={{ flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%" }}>
      <text fg="red">{error}</text>
      <text fg="gray">Press Enter or q to exit.</text>
    </box>
  );
}

const root = createRoot(await createCliRenderer());
root.render(<App />);

