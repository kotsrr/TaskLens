# TaskLens — VS Code extension

**Author:** Коцоев Руслан Тамерланович  
**Group:** M3103  
**IDE:** Visual Studio Code  
**Version:** 1.0.0

TaskLens searches a workspace for task markers in source-code comments and presents the results in a structured tree.

## Features

- Finds `TODO`, `FIXME`, `BUG`, and `HACK` markers.
- Assigns priorities: BUG — Critical, FIXME — High, HACK — Medium, TODO — Low.
- Groups tasks by file in the Explorer panel.
- Sorts tasks by priority and line number.
- Opens the source file at the selected task.
- Exports a Markdown report with totals and per-file details.
- Skips common generated/dependency directories.

## Requirements

- Visual Studio Code 1.85 or newer
- Node.js and npm
- TypeScript compiler (installed through the project dependencies)

## Run in VS Code

1. Open this folder in VS Code.
2. Run `npm install` in the integrated terminal.
3. Run `npm run compile`.
4. Press `F5` to launch the Extension Development Host.
5. Open a folder in the new VS Code window.
6. Use **TaskLens: Scan Workspace** from the Command Palette, or open **TaskLens Tasks** in Explorer.
7. Use **TaskLens: Export Markdown Report** to save a report.

## Architecture

- `scanWorkspace()` discovers files, reads lines, recognizes markers and creates `Task` records.
- `TaskLensProvider` implements `TreeDataProvider` and groups records with a `Map`.
- `TaskTreeItem` represents either a file group or a task.
- `createMarkdownReport()` aggregates priorities and groups tasks for export.
- `activate()` registers commands and connects the provider to the VS Code Explorer view.

## Data model

Each task contains its marker type, priority, description, relative file path, zero-based line index and absolute path. A `Map<string, Task[]>` is used to group tasks by file; a second `Map<Priority, number>` calculates summary counts.

## AI use disclosure

AI assistance was used to prepare a draft implementation, project structure and report text.

## Repository

`<https://github.com/kotsrr/TaskLens.git>`.
