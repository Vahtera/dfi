import type {
  AppCategory,
  AppEntry,
  ParsedApps,
} from "../types";

const CATEGORY_ORDER: Array<{ name: AppCategory["name"]; label: string }> = [
  { name: "apps", label: "CLI applications" },
  { name: "python_apps", label: "Python applications" },
  { name: "guiapps", label: "GUI applications" },
  { name: "extras", label: "Extra applications" },
];

const CATEGORY_RE = /^(apps|python_apps|guiapps|extras)\s*=\s*\(\s*$/;
const ARRAY_CLOSE_RE = /^\s*\)\s*$/;

/** A single quoted entry inside a bash array: `'some value'` */
const QUOTED_ENTRY_RE = /^'(.*)'$/;

export interface RawArrayLines {
  name: AppCategory["name"];
  startLine: number;
  closeLine: number;
  entries: AppEntry[];
}

/**
 * Parse `apps.list` without evaluating it.
 *
 * Operates on raw lines. Each category array is located by its `name=(` header,
 * entries are collected until the matching `)`, and entry text is preserved
 * exactly (including inner delimiters like `|` and `::`).
 *
 * Comments and blank lines outside arrays are preserved as-is by the serializer
 * because only entry lines inside arrays are rewritten.
 */
export function parseAppsList(text: string): ParsedApps {
  const lines = text.split("\n");
  const categories: AppCategory[] = CATEGORY_ORDER.map(({ name, label }) => ({
    name,
    label,
    entries: [],
  }));
  const byName = new Map(categories.map((c) => [c.name, c]));

  let current: RawArrayLines | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!current) {
      const m = trimmed.match(CATEGORY_RE);
      if (m) {
        const name = m[1] as AppCategory["name"];
        current = {
          name,
          startLine: i,
          closeLine: -1,
          entries: [],
        };
      }
      continue;
    }

    // Inside an array: look for the closing paren.
    if (ARRAY_CLOSE_RE.test(trimmed)) {
      current.closeLine = i;
      const cat = byName.get(current.name);
      if (cat) cat.entries = current.entries;
      current = null;
      continue;
    }

    // Collect quoted entry lines.
    const qm = trimmed.match(QUOTED_ENTRY_RE);
    if (qm) {
      current.entries.push({
        category: current.name,
        raw: qm[1],
        selected: true,
      });
    }
    // Non-quoted, non-closing lines inside an array (e.g. comments) are ignored
    // for entry purposes but left untouched by the serializer.
  }

  return { categories };
}

/**
 * Serialize selected entries back into the original text.
 *
 * For each category array, entry lines between the header and the closing `)`
 * are rewritten: selected entries keep their original text, unselected entries
 * are removed entirely (the line is blanked). This preserves the array syntax,
 * ordering, comments outside arrays, and empty arrays.
 */
export function serializeAppsList(
  originalText: string,
  categories: AppCategory[],
): string {
  const lines = originalText.split("\n");
  const byName = new Map(categories.map((c) => [c.name, c]));

  // Re-parse to locate array boundaries in the original text.
  const boundaries = new Map<AppCategory["name"], { start: number; close: number }>();
  let current: AppCategory["name"] | null = null;
  let start = -1;

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!current) {
      const m = trimmed.match(CATEGORY_RE);
      if (m) {
        current = m[1] as AppCategory["name"];
        start = i;
      }
      continue;
    }
    if (ARRAY_CLOSE_RE.test(trimmed)) {
      boundaries.set(current, { start, close: i });
      current = null;
      start = -1;
    }
  }

  for (const [name, { start, close }] of boundaries) {
    const cat = byName.get(name);
    if (!cat) continue;

    const selectedSet = new Set(cat.entries.filter((e) => e.selected).map((e) => e.raw));

    // Rewrite entry lines within the array. Keep header and close lines intact.
    for (let i = start + 1; i < close; i++) {
      const trimmed = lines[i].trim();
      const qm = trimmed.match(QUOTED_ENTRY_RE);
      if (qm) {
        if (!selectedSet.has(qm[1])) {
          // Remove unselected entry: blank the line entirely. Empty lines are
          // valid inside a bash array and preserve the array structure.
          lines[i] = "";
        }
      }
    }
  }

  return lines.join("\n");
}
