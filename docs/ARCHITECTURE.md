# TaskLens architecture and developer documentation

## Purpose

TaskLens is a Visual Studio Code extension for collecting and prioritizing task markers written in source-code comments.

## Processing flow

```text
User command / extension activation
              |
              v
       scanWorkspace()
              |
      find workspace files
              |
       read file line by line
              |
      recognize TODO/FIXME/BUG/HACK
              |
       create Task objects
              |
       sort by priority, file, line
              |
              v
       TaskLensProvider
              |
       group with Map<file, Task[]>
              |
       Explorer tree view
          /          \
  open selected      export Markdown
  source location    summary report
```

## Main structures

### Task

`Task` stores the marker type, priority, text, relative path, line number and absolute path.

### TaskLensProvider

Implements VS Code's `TreeDataProvider`. The provider stores an array of tasks and groups it by file using `Map<string, Task[]>`. When the data changes, it fires `onDidChangeTreeData`.

### TaskTreeItem

Represents either a file node or an individual task node. A task node stores a command that opens the corresponding source line.

### Priority mapping

| Marker | Priority |
|---|---|
| BUG | Critical |
| FIXME | High |
| HACK | Medium |
| TODO | Low |

## Commands

- `tasklens.scan` — scan the open workspace.
- `tasklens.refresh` — repeat the scan and refresh the tree.
- `tasklens.export` — scan and export a Markdown report.
- `tasklens.openTask` — internal command to navigate to a task.

## Limitations

The initial implementation uses a line-oriented comment-marker expression. It is suitable for common comment styles but does not parse programming-language syntax trees; therefore, a marker-looking string inside a string literal can be detected as a task. Very large workspaces are limited to the first 10,000 files per scan.
