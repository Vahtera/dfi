import React from "react";
import type { AppCategoryName, SettingState } from "../types";
import { SelectionState } from "../state/selection";
import { stateToIntent } from "../parsers/options";

const CATEGORY_LABELS: Record<AppCategoryName, string> = {
  apps: "CLI applications",
  python_apps: "Python applications",
  guiapps: "GUI applications",
  extras: "Extra applications",
};

interface ConfirmationScreenProps {
  settingsMap: Map<string, SettingState>;
  categoriesMap: Map<string, AppEntry[]>;
  selection: SelectionState;
  onConfirm: () => void;
  onBack: () => void;
}

type AppEntry = {
  category: AppCategoryName;
  raw: string;
  selected: boolean;
};

export function ConfirmationScreen({
  settingsMap,
  categoriesMap,
  selection,
  onConfirm,
  onBack,
}: ConfirmationScreenProps) {
  const settings = Array.from(settingsMap.entries());
  const installCount = settings.filter(
    ([, s]) => stateToIntent(s) === "install",
  ).length;
  const dontInstallCount = settings.length - installCount;

  const order: AppCategoryName[] = [
    "apps",
    "python_apps",
    "guiapps",
    "extras",
  ];

  let totalSelected = 0;
  let totalUnselected = 0;

  return (
    <box style={{ flexDirection: "column", height: "100%", padding: 1 }}>
      <text fg="cyan">
        <b>Confirm your choices</b>
      </text>
      <text fg="gray">
        The dotfiles repository will be modified and the installer started.
      </text>

      <box style={{ marginTop: 1 }}>
        <text fg="gray">
          <b>Settings</b>
        </text>
        <text fg="white">
          Install: {installCount} · Don't install: {dontInstallCount}
        </text>
        <text fg="gray">
          ({settings.length} total)
        </text>
      </box>

      <box style={{ marginTop: 1 }}>
        <text fg="gray">
          <b>Applications</b>
        </text>
        {order.map((cat) => {
          const entries = categoriesMap.get(cat) ?? [];
          const selected = entries.filter((e) => e.selected).length;
          const unselected = entries.length - selected;
          totalSelected += selected;
          totalUnselected += unselected;
          return (
            <box key={cat} style={{ flexDirection: "row", marginBottom: 1 }}>
              <text fg="gray">{CATEGORY_LABELS[cat]}:</text>
              <text fg="white" style={{ marginLeft: 1 }}>
                {selected}/{entries.length}
              </text>
            </box>
          );
        })}
        <text fg="gray">
          Total: {totalSelected} selected · {totalUnselected} unselected
          ({totalSelected + totalUnselected} total)
        </text>
      </box>

      <box style={{ marginTop: 1 }}>
        <text fg="yellow">
          Press Enter to confirm and start installation, or Esc to go back.
        </text>
      </box>

      <box style={{ flexDirection: "row", marginTop: 1 }}>
        <text fg="gray">
          [Enter] Confirm   [Esc] Back
        </text>
      </box>
    </box>
  );
}
