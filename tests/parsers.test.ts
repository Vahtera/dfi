import { describe, it, expect } from "bun:test";
import type { SettingState } from "../src/types";
import { parseOptionsList, serializeOptionsList } from "../src/parsers/options";
import { parseAppsList, serializeAppsList } from "../src/parsers/apps";
import * as fs from "fs";
import * as path from "path";

const FIXTURES = path.join(__dirname, "fixtures");
const OPTIONS_TEXT = fs.readFileSync(path.join(FIXTURES, "options.list"), "utf8");
const APPS_TEXT = fs.readFileSync(path.join(FIXTURES, "apps.list"), "utf8");

describe("parseOptionsList", () => {
  it("parses all settings from the actual options.list", () => {
    const result = parseOptionsList(OPTIONS_TEXT);
    expect(result.settings.length).toBeGreaterThan(0);

    const byKey = new Map(result.settings.map((s) => [s.key, s.value]));
    expect(byKey.get("setup_ssh")).toBe("always");
    expect(byKey.get("update_package_manager")).toBe("always"); // ask_yes → Install → always
    expect(byKey.get("install_app_list")).toBe("always"); // ask_no → Install → always
    expect(byKey.get("clear_package_cache")).toBe("always"); // ask_no → Install → always
    expect(byKey.get("disable_ipv6")).toBe("always");
  });

  it("converts ask_yes and ask_no to Install (always)", () => {
    const text = "foo=ask_yes\nbar=ask_no\nbaz=never\nqux=always\n";
    const result = parseOptionsList(text);
    const byKey = new Map(result.settings.map((s) => [s.key, s.value]));
    expect(byKey.get("foo")).toBe("always");
    expect(byKey.get("bar")).toBe("always");
    expect(byKey.get("baz")).toBe("never");
    expect(byKey.get("qux")).toBe("always");
  });

  it("detects the nerdfonts array block", () => {
    const result = parseOptionsList(OPTIONS_TEXT);
    expect(result.nerdfontsRaw).toContain("Meslo");
    expect(result.nerdfontsRaw).toContain("FiraMono");
    expect(result.nerdfontsRaw).toContain("Terminus");
    expect(result.nerdfontsRaw).toContain("OpenDyslexic");
  });

  it("skips comments and blank lines", () => {
    const text = "# comment\n\nfoo=always\n# another\nbar=never\n";
    const result = parseOptionsList(text);
    expect(result.settings.map((s) => s.key)).toEqual(["foo", "bar"]);
  });
});

describe("serializeOptionsList", () => {
  it("preserves comments, blanks, and nerdfonts byte-for-byte", () => {
    const parsed = parseOptionsList(OPTIONS_TEXT);
    const settings = parsed.settings.map((s) => ({ ...s }));
    const output = serializeOptionsList(OPTIONS_TEXT, settings);

    // Comments should be preserved.
    expect(output).toContain("# Values: always, never, ask_no (ask; default No), ask_yes (ask; default Yes).");
    // Blank lines preserved.
    expect(output).toMatch(/\n\n/);
    // nerdfonts array preserved exactly.
    expect(output).toContain("nerdfonts=(");
    expect(output).toContain("    Meslo");
    expect(output).toContain("    FiraMono");
    expect(output).toContain("    Terminus");
    expect(output).toContain("    OpenDyslexic");
    expect(output).toContain(")");
  });

  it("rewrites only the value part of key=value lines", () => {
    const text = "setup_ssh=always\ndisable_ipv6=never\n";
    const parsed = parseOptionsList(text);
    const settings = parsed.settings.map((s) => ({
      ...s,
      value: (s.value === "always" ? "never" : "always") as SettingState,
    }));
    const output = serializeOptionsList(text, settings);
    expect(output).toContain("setup_ssh=never");
    expect(output).toContain("disable_ipv6=always");
  });

  it("preserves ordering of settings", () => {
    const text = "zebra=always\nalpha=never\n";
    const parsed = parseOptionsList(text);
    const output = serializeOptionsList(text, parsed.settings);
    const lines = output.split("\n");
    expect(lines[0]).toContain("zebra");
    expect(lines[1]).toContain("alpha");
  });
});

describe("parseAppsList", () => {
  it("parses all four categories from the actual apps.list", () => {
    const result = parseAppsList(APPS_TEXT);
    const byName = new Map(result.categories.map((c) => [c.name, c.entries.length]));
    expect(byName.get("apps")).toBeGreaterThan(0);
    expect(byName.get("python_apps")).toBe(2);
    expect(byName.get("guiapps")).toBeGreaterThan(0);
    expect(byName.get("extras")).toBeGreaterThan(0);
  });

  it("parses python_apps category correctly", () => {
    const result = parseAppsList(APPS_TEXT);
    const pythonApps = result.categories.find((c) => c.name === "python_apps");
    expect(pythonApps?.entries.map((e) => e.raw)).toEqual(["epy-reader", "tuir"]);
    expect(pythonApps?.entries.every((e) => e.selected)).toBe(true);
  });

  it("preserves special entry formats (pipes, colons, spaces)", () => {
    const result = parseAppsList(APPS_TEXT);
    const guiapps = result.categories.find((c) => c.name === "guiapps");
    const kitty = guiapps?.entries.find((e) => e.raw.startsWith("Kitty|"));
    expect(kitty).toBeDefined();
    expect(kitty!.raw).toBe("Kitty|always|install_if_available|kitty");

    const discord = guiapps?.entries.find((e) => e.raw.startsWith("Discord|"));
    expect(discord!.raw).toBe("Discord|always|install_desktop_app|discord|com.discordapp.Discord");

    const extras = result.categories.find((c) => c.name === "extras");
    const croc = extras?.entries.find((e) => e.raw.startsWith("croc::"));
    expect(croc!.raw).toContain("croc::curl");
  });

  it("comments inside arrays are ignored for entry collection", () => {
    const text = "apps=(\n    # a comment\n    'bash'\n)\n";
    const result = parseAppsList(text);
    const apps = result.categories.find((c) => c.name === "apps");
    expect(apps?.entries.map((e) => e.raw)).toEqual(["bash"]);
  });
});

describe("serializeAppsList", () => {
  it("removes unselected entries from arrays", () => {
    const text = "apps=(\n    'bash'\n    'git'\n    'neovim'\n)\n";
    const parsed = parseAppsList(text);
    const apps = parsed.categories.find((c) => c.name === "apps")!;
    // Deselect 'git'
    apps.entries[1].selected = false;
    const output = serializeAppsList(text, parsed.categories);
    expect(output).toContain("'bash'");
    expect(output).toContain("'neovim'");
    expect(output).not.toContain("'git'");
  });

  it("preserves valid bash array syntax with blank lines for removed entries", () => {
    const text = "apps=(\n    'bash'\n    'git'\n)\n";
    const parsed = parseAppsList(text);
    const apps = parsed.categories.find((c) => c.name === "apps")!;
    apps.entries[1].selected = false; // deselect git
    const output = serializeAppsList(text, parsed.categories);
    expect(output).toContain("apps=(");
    expect(output).toContain(")");
    // 'git' line should be blanked, not removed entirely, preserving array structure.
    const lines = output.split("\n");
    const gitLineIndex = lines.findIndex((l) => l.trim() === "'git'");
    expect(gitLineIndex).toBe(-1);
  });

  it("preserves empty arrays", () => {
    const text = "apps=()\n";
    const parsed = parseAppsList(text);
    const output = serializeAppsList(text, parsed.categories);
    expect(output).toContain("apps=()");
  });

  it("preserves comments and structural formatting outside arrays", () => {
    const text = "# header comment\n\napps=(\n    'bash'\n)\n\n# footer\n";
    const parsed = parseAppsList(text);
    const output = serializeAppsList(text, parsed.categories);
    expect(output).toContain("# header comment");
    expect(output).toContain("# footer");
    expect(output).toMatch(/\n\n/);
  });

  it("preserves original entry strings exactly", () => {
    const text = "apps=(\n    'bash'\n    'git, git-core'\n)\n";
    const parsed = parseAppsList(text);
    const output = serializeAppsList(text, parsed.categories);
    expect(output).toContain("'git, git-core'");
  });
});
