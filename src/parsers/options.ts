import type { ParsedOptions, Setting, SettingState } from "../types";

const INTENT_TO_STATE: Record<string, SettingState> = {
  always: "always",
  ask_yes: "always",
  ask_no: "always",
  never: "never",
};

const STATE_TO_VALUE: Record<SettingState, string> = {
  always: "always",
  never: "never",
};

/**
 * Parse an `options.list` file without evaluating it.
 *
 * Strategy: operate on the raw lines. Comments, blank lines and the `nerdfonts`
 * array block are left untouched byte-for-byte. Only the value part of
 * `key=value` setting lines is tracked for modification.
 */
export function parseOptionsList(text: string): ParsedOptions {
  const lines = text.split("\n");
  const settings: Setting[] = [];
  let nerdfontsStart = -1;
  let nerdfontsEnd = -1;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    // Detect the nerdfonts array block: `nerdfonts=(` ... `)`.
    if (/^nerdfonts\s*=\s*\(/.test(trimmed)) {
      nerdfontsStart = i;
      // Find the closing paren on a subsequent line (allow multiline).
      for (let j = i + 1; j < lines.length; j++) {
        if (/^\s*\)/.test(lines[j])) {
          nerdfontsEnd = j;
          break;
        }
      }
      // If no closer found, treat just this line as the block.
      if (nerdfontsEnd === -1) nerdfontsEnd = i;
      i = nerdfontsEnd;
      continue;
    }

    // Skip comments and blank lines.
    if (trimmed === "" || trimmed.startsWith("#")) continue;

    // Parse `key=value` settings.
    const eq = line.indexOf("=");
    if (eq === -1) continue;

    const key = line.slice(0, eq).trim();
    if (!key) continue;

    const value = line.slice(eq + 1).trim();
    const state = INTENT_TO_STATE[value] ?? "never";

    settings.push({
      key,
      value: state,
      lineIndex: i,
    });
  }

  let nerdfontsRaw = "";
  if (nerdfontsStart !== -1) {
    nerdfontsRaw = lines.slice(nerdfontsStart, nerdfontsEnd + 1).join("\n");
  }

  return {
    settings,
    nerdfontsRaw,
    commentsAndBlanks: [],
  };
}

/**
 * Serialize settings back to the original text, replacing only the value part
 * of each `key=value` line. Everything else (comments, blanks, nerdfonts
 * array, ordering) is preserved exactly as in the original.
 */
export function serializeOptionsList(
  originalText: string,
  settings: Setting[],
): string {
  const lines = originalText.split("\n");
  const byLine = new Map<number, Setting>();
  for (const s of settings) {
    byLine.set(s.lineIndex, s);
  }

  for (let i = 0; i < lines.length; i++) {
    const s = byLine.get(i);
    if (!s) continue;

    const line = lines[i];
    const eq = line.indexOf("=");
    if (eq === -1) continue;

    const keyPart = line.slice(0, eq + 1); // includes '='
    const newValue = STATE_TO_VALUE[s.value];
    lines[i] = `${keyPart}${newValue}`;
  }

  return lines.join("\n");
}

/** Convert a user-facing install intent to the persisted setting state. */
export function intentToState(intent: "install" | "dont-install"): SettingState {
  return intent === "install" ? "always" : "never";
}

/** Convert a persisted setting state to a user-facing install intent. */
export function stateToIntent(state: SettingState): "install" | "dont-install" {
  return state === "always" ? "install" : "dont-install";
}
