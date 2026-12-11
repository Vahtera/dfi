import type {
  AppCategory,
  AppCategoryName,
  AppEntry,
  Setting,
  SettingState,
} from "../types";

export class SelectionState {
  private settings: Map<string, SettingState> = new Map();
  private apps: Map<string, AppEntry[]> = new Map();

  /** Initialize from parsed dotfiles data. All apps start selected. */
  initialize(settings: Setting[], categories: AppCategory[]): void {
    this.settings.clear();
    this.apps.clear();

    for (const s of settings) {
      this.settings.set(s.key, s.value);
    }

    for (const cat of categories) {
      const entries = cat.entries.map((e) => ({ ...e }));
      this.apps.set(cat.name, entries);
    }
  }

  // ---- Settings ----

  getSetting(key: string): SettingState | undefined {
    return this.settings.get(key);
  }

  setSetting(key: string, value: SettingState): void {
    this.settings.set(key, value);
  }

  toggleSetting(key: string): SettingState {
    const current = this.settings.get(key) ?? "never";
    const next: SettingState = current === "always" ? "never" : "always";
    this.settings.set(key, next);
    return next;
  }

  getAllSettings(): Map<string, SettingState> {
    return new Map(this.settings);
  }

  // ---- Apps ----

  getCategory(name: AppCategoryName): AppEntry[] {
    return this.apps.get(name) ?? [];
  }

  getAllCategories(): Map<string, AppEntry[]> {
    return new Map(this.apps);
  }

  toggleApp(category: AppCategoryName, raw: string): boolean {
    const entries = this.apps.get(category);
    if (!entries) return false;

    const entry = entries.find((e) => e.raw === raw);
    if (!entry) return false;

    entry.selected = !entry.selected;
    return entry.selected;
  }

  selectAll(category: AppCategoryName): void {
    const entries = this.apps.get(category);
    if (!entries) return;
    for (const e of entries) e.selected = true;
  }

  selectNone(category: AppCategoryName): void {
    const entries = this.apps.get(category);
    if (!entries) return;
    for (const e of entries) e.selected = false;
  }

  getSelectedCount(category: AppCategoryName): number {
    return (this.apps.get(category) ?? []).filter((e) => e.selected).length;
  }

  getTotalCount(category: AppCategoryName): number {
    return (this.apps.get(category) ?? []).length;
  }

  getAllSelectedCounts(): { selected: number; total: number } {
    let selected = 0;
    let total = 0;
    for (const entries of this.apps.values()) {
      total += entries.length;
      selected += entries.filter((e) => e.selected).length;
    }
    return { selected, total };
  }

  /** Build settings array for serialization (lineIndex filled by parser). */
  settingsArray(): Setting[] {
    return Array.from(this.settings.entries()).map(([key, value]) => ({
      key,
      value,
      lineIndex: -1,
    }));
  }
}
