# DFI — Dotfiles Installer
## Complete Development Specification

### 1. Project Overview

Build **DFI (Dotfiles Installer)**, a standalone, interactive TUI application that acts as a graphical-in-the-terminal wrapper around my existing dotfiles installation script.

The purpose is to make selecting configuration options and applications easy before launching the existing installer.

**Technology stack:**
- TypeScript
- React
- OpenTUI (`@opentui/react`)
- Bun, if required by the current OpenTUI runtime

The application must be standalone. It must not depend on an existing local clone of my dotfiles repository.

### 2. Distribution and Launching

DFI should be downloadable and executable in one command:

`bash -c "$(curl -fsSL https://raw.githubusercontent.com/Vahtera/dfi/main/start.sh)"`

The project should have its own GitHub repository:

`https://github.com/Vahtera/dfi`

Implement `start.sh` as a lightweight bootstrap launcher.

Its responsibilities:

1. Check for required runtime dependencies.
2. If the required Bun runtime is missing, provide a safe bootstrap solution without requiring root privileges or silently modifying system-wide configuration.
3. Download the latest DFI source from its GitHub repository.
4. Install or resolve the necessary dependencies.
5. Launch the application.
6. Clean up temporary source files and other temporary resources when DFI exits.

Do not require the user to manually clone the DFI repository.

Do not require a permanent DFI installation.

Avoid unnecessary changes to the user's system.

### 3. Dotfiles Repository Management

The dotfiles repository is:

`https://github.com/Vahtera/dotfiles`

**Always perform a fresh clone. Never reuse an existing clone.**

Every launch must retrieve the latest repository contents from GitHub.

Use a unique temporary directory, preferably under `${TMPDIR:-/tmp}`.

For example:

`/tmp/dfi-XXXXXX/`

The repository should be cloned into a subdirectory within that temporary directory.

Requirements:

- Always clone the latest available version from the default branch.
- Never use an existing local clone.
- Never modify the user's actual dotfiles directory.
- Never leave the cloned repository behind.
- Clean up the temporary directory after the application exits, including when interrupted with Ctrl+C.
- Handle failed clones and interrupted downloads gracefully.
- Do not delete anything outside DFI's own temporary directories.

Use appropriate cleanup traps and signal handling.

## 4. Repository Inspection and File Formats

After cloning, inspect:

- `options.list`
- `apps.list`
- `setup.sh`

The actual files are the source of truth.

The application must understand their existing formats rather than imposing new formats.

#### options.list

DFI only needs to understand two states:

- `always` = Install
- `never` = Don't install

The existing values `ask_yes` and `ask_no` must both be interpreted as Install when loading the file.

In other words:

- `always` → Install
- `ask_yes` → Install
- `ask_no` → Install
- `never` → Don't install

DFI must not expose the original four-state system in its interface.

All settings should be presented as simple binary selections: Install / Don't install.

When saving `options.list`, normalize every configurable setting to either `always` or `never`.

#### Nerd Fonts exception

The `nerdfonts` array is not a configurable selection.

DFI must:
- Never display individual font names.
- Never modify the array.
- Never reorder or reformat the array.
- Preserve its original contents exactly.

The `install_nerdfonts` setting is an ordinary binary selection and must be displayed in the Settings panel.

#### apps.list

The current file contains four separate categories:

1. `apps` — CLI applications.
2. `python_apps` — Python applications.
3. `guiapps` — GUI applications.
4. `extras` — Additional CLI applications.

These four categories must remain distinct throughout the application.

Preserve their original structures and entry formats.

### 5. Main TUI Design

Create a polished, modern terminal interface using OpenTUI's React renderer.

#### Two-panel layout

The main selection interface must have two clearly separated panels.

**LEFT PANEL — SETTINGS**

Displays configurable entries from `options.list`.

Each setting should have:
- Its setting name.
- A binary selection state.
- A clear Install / Don't install indicator.

Use visually distinct indicators, for example:

- `[✓] Install`
- `[ ] Don't install`

The interface must not expose `always`, `never`, `ask_yes`, or `ask_no` as user-facing choices.

When loading the settings:
- `always`, `ask_yes`, and `ask_no` all become Install.
- `never` becomes Don't install.

When saving:
- Install becomes `always`.
- Don't install becomes `never`.

Toggling a setting must immediately update its selection state.

**RIGHT PANEL — APPLICATIONS**

Display applications grouped under four distinct headings:

1. CLI applications
2. Python applications
3. GUI applications
4. Extra applications

Never merge these categories into one list.

Each application has an individual checkbox.

Selected applications remain in their original list.

Unselected applications must be removed from their respective list when saving.

Preserve exact original entry strings, including package aliases, installer arguments, and special delimiters.

Do not attempt to interpret or resolve package names or installation commands.

#### Nerd Fonts

Only display the `install_nerdfonts` setting.

Never display or modify the individual entries in the `nerdfonts` array.

### 6. Keyboard Navigation

The entire application must be usable without a mouse.

Suggested keyboard controls:

- `Tab` / `Shift+Tab` — Switch between panels.
- `↑` / `↓` — Navigate entries.
- `Space` — Toggle application selection or cycle setting state.
- `A` — Select all applications in the focused application category.
- `N` — Deselect all applications in the focused application category.
- `Enter` — Confirm the current action.
- `Esc` — Go back.
- `?` — Display keyboard shortcuts.
- `Ctrl+C` — Exit safely.

You may improve these controls if OpenTUI has a more natural interaction pattern.

Always display relevant shortcuts in the footer.

Do not sacrifice keyboard accessibility for visual styling.

### 7. Selection Summary and Confirmation

Before writing any files, display a confirmation screen.

Show:

**Settings**
- Number of `always` settings.
- Number of `ask_yes` settings.
- Number of `ask_no` settings.
- Number of `never` settings.

**Applications**
- Selected and unselected counts.
- Breakdown by category.

Provide a clear confirmation prompt.

The user must explicitly confirm before DFI writes anything or starts the installation.

Allow the user to return to the selection screen and make changes.

### 8. File Modification Rules

DFI may modify ONLY:

- `options.list`
- `apps.list`

#### options.list

- Preserve all original setting identifiers.
- Preserve ordering.
- Interpret `always`, `ask_yes`, and `ask_no` as Install.
- Interpret `never` as Don't install.
- Write `always` for Install.
- Write `never` for Don't install.
- Preserve comments and blank lines.
- Preserve the `nerdfonts` array exactly, byte-for-byte if possible.
- Do not modify individual Nerd Font entries.

#### apps.list

- Preserve all four original categories.
- Preserve original ordering within each category.
- Preserve exact entry strings.
- Remove unselected entries from their respective arrays.
- Preserve comments and structural formatting.
- Preserve valid Bash array syntax, including empty arrays.

#### Safety

Never use `source`, `eval`, or execute the contents of either list file to parse them.

Implement proper parsers for the existing formats.

Retain the original file contents before making changes.

Generate and validate both updated files before writing either.

Use temporary files and atomic replacement where possible.

If either write fails, attempt to restore both original files.

Do not execute `setup.sh` unless both files have been successfully written and verified.

### 9. Installation Execution

After the user explicitly confirms their selections, execute:

`./setup.sh --auto-yes`

Use the cloned repository as the working directory.

The `--auto-yes` argument is mandatory.

This is important because DFI intentionally simplifies the installer's settings into a binary Install / Don't install interface.

All settings selected as Install are written as `always`. All settings selected as Don't install are written as `never`.

The installer's remaining prompts should be automatically answered YES by `--auto-yes`.

Display the actual output of the installation script in a scrollable terminal-like interface.

Do not invent progress indicators or use arbitrary progress bars.

### 10. Cleanup

After installation finishes, or if the user exits before installation:

- Terminate any remaining child processes where appropriate.
- Remove the temporary dotfiles clone.
- Remove temporary generated files.
- Remove temporary DFI source and dependency files created by the bootstrap launcher.
- Restore terminal state.
- Exit cleanly.

Cleanup must also work when the user presses Ctrl+C.

Never delete directories or files outside DFI's explicitly created temporary workspace.

### 11. Architecture

Keep the implementation modular.

Suggested structure:

- `src/core/` — Repository cloning and filesystem management.
- `src/parsers/` — Parsing and serialization of both list files.
- `src/components/` — Reusable OpenTUI components.
- `src/screens/` — Main interface, confirmation and installation screens.
- `src/installer/` — setup.sh execution and output streaming.
- `src/state/` — Application state and selection management.
- `src/types/` — Shared TypeScript types.

Root-level files should include:

- `start.sh` — Bootstrap launcher.
- `package.json`
- `tsconfig.json`
- Appropriate Bun configuration if needed.
- `README.md`

Keep filesystem operations separate from UI state.

Do not put the entire application into one React component.

### 12. Visual Design

Aim for a simple but fancy terminal aesthetic.

Design principles:

- Clean and uncluttered.
- Clear visual hierarchy.
- Consistent spacing.
- Distinct panels.
- Subtle use of colors.
- Obvious selection indicators.
- Good contrast.
- Informative status indicators.

Avoid excessive ASCII decoration, unnecessary animations, and visual clutter.

The application should look polished without compromising readability.

### 13. Development Process

Before implementing:

1. Inspect the actual `options.list` and `apps.list` formats.
2. Inspect `setup.sh` to understand how it consumes both files.
3. Consult the current official OpenTUI documentation.
4. Verify the current React renderer API.
5. Verify the runtime requirements and available components.
6. Design the parsers and serialization strategy before implementing the UI.

Do not guess OpenTUI API names or use outdated examples.

Do not rewrite or refactor my existing dotfiles installer.

DFI is a wrapper, not a replacement for the existing installation system.

### 14. Testing

Implement tests for the most important functionality.

At minimum, test:

- Parsing the actual `options.list`.
- Parsing all four categories in `apps.list`.
- Preserving comments and formatting.
- Preserving special entry formats.
- Changing settings between all four supported values.
- Removing unselected applications.
- Handling empty application categories.
- Serializing both files correctly.
- Ensuring no other repository files are modified.
- Restoring original files after a failed write.
- Temporary directory cleanup.
- Handling unsuccessful setup.sh execution.

Use copies of the actual supplied list files as test fixtures.

Do not run the real setup.sh as part of automated tests.

### 15. Completion Criteria

DFI is complete when:

- It can be launched with the documented one-line curl command.
- It works independently of any existing dotfiles clone.
- It always fetches a fresh dotfiles repository.
- It displays settings and applications in a two-panel TUI.
- All four setting states work correctly.
- Applications can be independently selected and deselected.
- The two list files retain their original formats.
- Only those two files are modified.
- The existing setup.sh executes after explicit confirmation.
- Actual installation output is displayed.
- All temporary files are cleaned up.
- Installation success and failure are correctly reported.

### Final Principle

Keep the application focused.

DFI should do three things exceptionally well:

1. Let the user configure the dotfiles installer.
2. Launch the existing installer.
3. Clean up after itself.

Do not turn this into a general-purpose dotfiles manager, package manager, or configuration management system.

Keep it lightweight, dependable, attractive, and easy to launch.
