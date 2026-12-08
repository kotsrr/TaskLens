# TaskLens manual test plan

| # | Action | Expected result |
|---|---|---|
| 1 | Open a workspace containing source files | TaskLens activates and scans the workspace |
| 2 | Add `// TODO: add validation` | A Low-priority TODO appears |
| 3 | Add `// FIXME: handle empty input` | A High-priority FIXME appears |
| 4 | Add `// BUG: prevent crash` | A Critical BUG appears |
| 5 | Expand a file node in TaskLens Tasks | Its tasks are listed in priority order |
| 6 | Click a task | The editor opens at the corresponding line |
| 7 | Run TaskLens: Export Markdown Report | A Markdown file with summary and grouped tasks is saved |
| 8 | Run TaskLens: Refresh Tasks after editing a marker | The tree reflects the changed workspace |

Record actual test results and add screenshots from the Extension Development Host before submitting.
