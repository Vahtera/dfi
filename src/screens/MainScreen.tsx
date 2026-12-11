import React, { useCallback, useEffect, useRef } from "react";
import type { AppCategoryName, AppEntry, SettingState } from "../types";
import type { ScrollBoxRenderable } from "@opentui/core";
import { SelectionState } from "../state/selection";
import { stateToIntent } from "../parsers/options";

const CATEGORY_LABELS: Record<AppCategoryName, string> = {
  apps: "CLI applications",
  python_apps: "Python applications",
  guiapps: "GUI applications",
  extras: "Extra applications",
};

interface MainScreenProps {
  dims: { width: number; height: number };
  settingsMap: Map<string, SettingState>;
  selection: SelectionState;
  focusedPanel: "settings" | AppCategoryName;
  focusedIndex: number;
}

export function MainScreen({
  dims,
  settingsMap,
  selection,
  focusedPanel,
  focusedIndex,
}: MainScreenProps) {
  const settings = Array.from(settingsMap.entries());

  return (
    <box style={{ flexDirection: "column", height: "100%", padding: 1 }}>
      <text fg="cyan">
        <b>DFI — Dotfiles Installer</b>
      </text>
      <text fg="gray">
        Select settings and applications, then press `c` to confirm.
      </text>
      <box style={{ flexDirection: "row", flexGrow: 1, minHeight: 0, marginTop: 1 }}>
        <SettingsPanel
          dims={dims}
          settings={settings}
          focused={focusedPanel === "settings"}
          focusedIndex={focusedIndex}
        />
        <AppsPanel
          dims={dims}
          selection={selection}
          focusedPanel={focusedPanel}
          focusedIndex={focusedIndex}
        />
      </box>
      <box style={{ marginTop: 1 }}>
        <text fg="gray">
          Tab: switch panels · ↑/↓: navigate · Space: toggle · A/N:
          select/deselect category · c: confirm · ?: help · Ctrl+C: exit
        </text>
      </box>
    </box>
  );
}

function SettingsPanel({
  dims,
  settings,
  focused,
  focusedIndex,
}: {
  dims: { width: number; height: number };
  settings: [string, SettingState][];
  focused: boolean;
  focusedIndex: number;
}) {
  const width = Math.floor(dims.width / 2) - 4;
  return (
    <box
      style={{
        flexDirection: "column",
        border: true,
        borderColor: focused ? "cyan" : "gray",
        padding: 1,
        width,
        shouldFill: true,
      }}
      title="SETTINGS"
      titleColor={focused ? "cyan" : "gray"}
    >
      {settings.map(([key, state], i) => {
        const intent = stateToIntent(state);
        const selected = focused && i === focusedIndex;
        return (
          <box
            key={key}
            style={{
              flexDirection: "row",
              marginBottom: 1,
              backgroundColor: selected ? "blue" : undefined,
            }}
          >
            <text fg="white">{selected ? "▸ " : "  "}</text>
            <text fg={intent === "install" ? "green" : "gray"}>
              [{intent === "install" ? "✓" : " "}]
            </text>
            <text fg="white">{key}</text>
            <text fg="gray" style={{ marginLeft: 2 }}>
              {intent === "install" ? "Install" : "Don't install"}
            </text>
          </box>
        );
      })}
      {settings.length === 0 && <text fg="gray">No settings found.</text>}
    </box>
  );
}

function AppsPanel({
  dims,
  selection,
  focusedPanel,
  focusedIndex,
}: {
  dims: { width: number; height: number };
  selection: SelectionState;
  focusedPanel: "settings" | AppCategoryName;
  focusedIndex: number;
}) {
  const width = Math.floor(dims.width / 2) - 4;
  const order: AppCategoryName[] = ["apps", "python_apps", "guiapps", "extras"];
  const ROWS_PER_CATEGORY = 10;

  /** Show only the user-facing part of an entry, keeping `entry.raw` intact for serialization. */
  const getDisplayName = useCallback(
    (entry: AppEntry, category: AppCategoryName): string => {
      if (category === "guiapps") {
        return entry.raw.split("|")[0]?.trim() ?? entry.raw;
      }
      if (category === "extras") {
        return entry.raw.split("::")[0]?.trim() ?? entry.raw;
      }
      return entry.raw;
    },
    [],
  );

  const scrollRefs = useRef<Record<AppCategoryName, ScrollBoxRenderable | null>>({
    apps: null,
    python_apps: null,
    guiapps: null,
    extras: null,
  });

  // Scroll the focused entry into view when focus changes (keyboard navigation).
  useEffect(() => {
    if (focusedPanel === "settings") return;
    const sb = scrollRefs.current[focusedPanel];
    if (!sb) return;
    const entries = selection.getCategory(focusedPanel);
    const idx = focusedIndex;
    if (idx < 0 || idx >= entries.length) return;
    sb.scrollChildIntoView(`${focusedPanel}-${idx}`, { align: "nearest" });
  }, [focusedPanel, focusedIndex, selection]);

  return (
    <box style={{ flexDirection: "column", width, flexGrow: 1, minHeight: 0,shouldFill: true }}>
      {order.map((cat) => {
        const entries = selection.getCategory(cat);
        const catFocused = focusedPanel === cat;
        const isCli = cat === "apps";

        return (
          <box
            key={cat}
            style={{
              flexDirection: "column",
              border: true,
              borderColor: catFocused ? "cyan" : "gray",
              marginBottom: 1,
              flexGrow: isCli ? 1 : 0,
              flexShrink: isCli ? 1 : 0,
              minHeight: 0,
              overflow: "hidden",
            }}
            title={CATEGORY_LABELS[cat]}
            titleColor={catFocused ? "cyan" : "gray"}
          >
            {/* <box
              style={{
                flexDirection: "row",
                //marginBottom: 1,
                //borderColor: catFocused ? "cyan" : "gray",
                //border: ["bottom"],
              }}
            >
              <text fg="gray">
                {"  "}
                {selection.getSelectedCount(cat)}/{selection.getTotalCount(cat)}
              </text>
            </box> */}

            <scrollbox
              ref={(el) => {
                scrollRefs.current[cat] = el as ScrollBoxRenderable | null;
              }}
              style={{
                flexDirection: "column",
                flexGrow: isCli ? 1 : 0,
                flexShrink: isCli ? 1 : 0,
                minHeight: 0,
                height: entries.length > 0 ? Math.min(entries.length, 6) : 1,
                shouldFill: false,
              }}
            >
              {entries.map((entry, i) => {
                const itemFocused = catFocused && i === focusedIndex;
                return (
                  <box
                    key={entry.raw}
                    id={`${cat}-${i}`}
                    style={{
                      flexDirection: "row",
                      backgroundColor: itemFocused ? "blue" : undefined,
                    }}
                  >
                    <text fg="white">{itemFocused ? "▸ " : "  "}</text>
                    <text fg={entry.selected ? "green" : "gray"}>
                      [{entry.selected ? "✓" : " "}]
                    </text>
                    <text fg="white">{getDisplayName(entry, cat)}</text>
                  </box>
                );
              })}
              {entries.length === 0 && <text fg="gray">(none)</text>}
            </scrollbox>
          </box>
        );
      })}
    </box>
  );
}
