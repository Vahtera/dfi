export type SettingState = "always" | "never";
export type InstallIntent = "install" | "dont-install";
export type AppCategoryName = "apps" | "python_apps" | "guiapps" | "extras";

export interface Setting {
  key: string;
  value: SettingState;
  lineIndex: number;
  indent?: string;
}

export interface AppEntry {
  category: "apps" | "python_apps" | "guiapps" | "extras";
  raw: string;
  selected: boolean;
}

export interface AppCategory {
  name: "apps" | "python_apps" | "guiapps" | "extras";
  label: string;
  entries: AppEntry[];
}

export interface ParsedOptions {
  settings: Setting[];
  nerdfontsRaw: string;
  commentsAndBlanks: Array<{ lineIndex: number; text: string }>;
}

export interface ParsedApps {
  categories: AppCategory[];
}

export interface DotfilesData {
  options: ParsedOptions;
  apps: ParsedApps;
}

export interface ConfirmationSummary {
  settings: {
    install: number;
    dontInstall: number;
  };
  apps: {
    selected: number;
    unselected: number;
    byCategory: Array<{ category: string; label: string; selected: number; total: number }>;
  };
}
