import * as vscode from 'vscode';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';

type TaskKind = 'TODO' | 'FIXME' | 'BUG' | 'HACK';
type Priority = 'Critical' | 'High' | 'Medium' | 'Low';

interface Task {
    kind: TaskKind;
    priority: Priority;
    message: string;
    file: string;
    line: number;
    absolutePath: string;
}

const PRIORITY: Record<TaskKind, Priority> = {
    BUG: 'Critical',
    FIXME: 'High',
    HACK: 'Medium',
    TODO: 'Low'
};

const MARKER_PATTERN =
    /(?:\/\/|#|\/\*|\*|<!--|--)\s*(TODO|FIXME|BUG|HACK)\b(?:\(([^)]*)\))?:?\s*(.*)/i;

class TaskLensProvider implements vscode.TreeDataProvider<TaskTreeItem> {
    private readonly changed = new vscode.EventEmitter<void>();
    readonly onDidChangeTreeData = this.changed.event;

    private tasks: Task[] = [];

    setTasks(tasks: Task[]): void {
        this.tasks = tasks;
        this.changed.fire();
    }

    getTreeItem(element: TaskTreeItem): vscode.TreeItem {
        return element;
    }

    getChildren(element?: TaskTreeItem): Thenable<TaskTreeItem[]> {
        if (!element) {
            const groups = new Map<string, Task[]>();
            for (const task of this.tasks) {
                const current = groups.get(task.file) ?? [];
                current.push(task);
                groups.set(task.file, current);
            }

            return Promise.resolve(
                [...groups.entries()]
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([file, tasks]) => TaskTreeItem.forFile(file, tasks.length))
            );
        }

        if (element.filePath) {
            const items = this.tasks
                .filter(task => task.file === element.filePath)
                .sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority)
                    || a.line - b.line);
            return Promise.resolve(items.map(task => TaskTreeItem.forTask(task)));
        }

        return Promise.resolve([]);
    }

    getTaskCount(): number {
        return this.tasks.length;
    }
    dispose(): void {
        this.changed.dispose();
    }
}

class TaskTreeItem extends vscode.TreeItem {
    constructor(
        label: string,
        collapsible: vscode.TreeItemCollapsibleState,
        public readonly filePath?: string,
        public readonly task?: Task
    ) {
        super(label, collapsible);
        if (task) {
            this.description = `${task.kind} · ${task.priority} · line ${task.line + 1}`;
            this.tooltip = `${task.file}:${task.line + 1}\n${task.message}`;
            this.command = {
                command: 'tasklens.openTask',
                title: 'Open task',
                arguments: [task]
            };
            this.iconPath = new vscode.ThemeIcon(iconFor(task.priority));
            this.contextValue = 'task';
        } else {
            this.contextValue = 'taskFile';
            this.iconPath = new vscode.ThemeIcon('file');
        }
    }

    static forFile(file: string, count: number): TaskTreeItem {
        const item = new TaskTreeItem(
            `${file} (${count})`,
            vscode.TreeItemCollapsibleState.Collapsed,
            file
        );
        item.tooltip = `${count} task(s)`;
        return item;
    }

    static forTask(task: Task): TaskTreeItem {
        return new TaskTreeItem(
            task.message || '(no description)',
            vscode.TreeItemCollapsibleState.None,
            undefined,
            task
        );
    }
}

function priorityRank(priority: Priority): number {
    return ({ Critical: 0, High: 1, Medium: 2, Low: 3 })[priority];
}

function iconFor(priority: Priority): string {
    return ({
        Critical: 'error',
        High: 'warning',
        Medium: 'tools',
        Low: 'checklist'
    })[priority];
}

/** Scans workspace files and returns structured task records. */
async function scanWorkspace(): Promise<Task[]> {
    const folders = vscode.workspace.workspaceFolders;
    if (!folders?.length) {
        vscode.window.showWarningMessage('TaskLens: open a folder or workspace first.');
        return [];
    }

    const uris = await vscode.workspace.findFiles(
        '**/*',
        '**/{node_modules,.git,.venv,dist,out,build}/**',
        10000
    );

    const tasks: Task[] = [];
    for (const uri of uris) {
        try {
            const content = await fs.readFile(uri.fsPath, 'utf8');
            const lines = content.split(/\r?\n/);
            const relative = vscode.workspace.asRelativePath(uri, false);

            lines.forEach((line, index) => {
                const match = MARKER_PATTERN.exec(line);
                if (!match) return;

                const kind = match[1].toUpperCase() as TaskKind;
                const owner = (match[2] ?? '').trim();
                const message = [owner ? `(${owner})` : '', match[3].trim()]
                    .filter(Boolean).join(' ');

                tasks.push({
                    kind,
                    priority: PRIORITY[kind],
                    message,
                    file: relative,
                    line: index,
                    absolutePath: uri.fsPath
                });
            });
        } catch {
            // Binary, unreadable, or temporarily locked files are skipped.
        }
    }

    return tasks.sort((a, b) =>
        priorityRank(a.priority) - priorityRank(b.priority)
        || a.file.localeCompare(b.file)
        || a.line - b.line
    );
}

/** Creates a Markdown summary, grouped by source file. */
function createMarkdownReport(tasks: Task[]): string {
    const counts = new Map<Priority, number>();
    for (const task of tasks) counts.set(task.priority, (counts.get(task.priority) ?? 0) + 1);

    const lines = [
        '# TaskLens — Workspace task report',
        '',
        `Generated: ${new Date().toLocaleString()}`,
        `Total tasks: **${tasks.length}**`,
        '',
        '## Summary',
        '',
        '| Priority | Count |',
        '|---|---:|',
        ...(['Critical', 'High', 'Medium', 'Low'] as Priority[])
            .map(priority => `| ${priority} | ${counts.get(priority) ?? 0} |`),
        '',
        '## Tasks',
        ''
    ];

    const groups = new Map<string, Task[]>();
    for (const task of tasks) {
        const group = groups.get(task.file) ?? [];
        group.push(task);
        groups.set(task.file, group);
    }

    for (const [file, fileTasks] of [...groups.entries()].sort(([a], [b]) => a.localeCompare(b))) {
        lines.push(`### ${file}`, '');
        for (const task of fileTasks) {
            lines.push(`- **${task.priority} — ${task.kind}**, line ${task.line + 1}: ${task.message || '(no description)'}`);
        }
        lines.push('');
    }

    return lines.join('\n');
}

export function activate(context: vscode.ExtensionContext): void {
    const provider = new TaskLensProvider();
    const view = vscode.window.createTreeView('taskLens.tasks', {
        treeDataProvider: provider,
        showCollapseAll: true
    });

    const scan = async (): Promise<void> => {
        await vscode.window.withProgress({
            location: vscode.ProgressLocation.Notification,
            title: 'TaskLens: scanning workspace...',
            cancellable: false
        }, async () => {
            const tasks = await scanWorkspace();
            provider.setTasks(tasks);
            vscode.window.showInformationMessage(`TaskLens: found ${tasks.length} task(s).`);
        });
    };

    context.subscriptions.push(
        view,
        provider,
        vscode.commands.registerCommand('tasklens.scan', scan),
        vscode.commands.registerCommand('tasklens.refresh', scan),
        vscode.commands.registerCommand('tasklens.openTask', async (task: Task) => {
            const document = await vscode.workspace.openTextDocument(task.absolutePath);
            const editor = await vscode.window.showTextDocument(document);
            const position = new vscode.Position(task.line, 0);
            editor.selection = new vscode.Selection(position, position);
            editor.revealRange(new vscode.Range(position, position), vscode.TextEditorRevealType.InCenter);
        }),
        vscode.commands.registerCommand('tasklens.export', async () => {
            const report = createMarkdownReport(await scanWorkspace());
            const uri = await vscode.window.showSaveDialog({
                defaultUri: vscode.Uri.file(path.join(
                    vscode.workspace.workspaceFolders?.[0].uri.fsPath ?? '',
                    'tasklens-report.md'
                )),
                filters: { Markdown: ['md'] }
            });
            if (!uri) return;
            await fs.writeFile(uri.fsPath, report, 'utf8');
            vscode.window.showInformationMessage(`TaskLens report saved: ${uri.fsPath}`);
        })
    );

    void scan();
}

export function deactivate(): void {
    // No background resources need explicit cleanup.
}
