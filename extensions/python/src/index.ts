import * as hone from '@honeide/api';
import { registerLspServer } from '../../shared/lsp-helpers';

let client: hone.LanguageServerClient | null = null;

export function activate(context: hone.ExtensionContext): void {
  const config = hone.workspace.getConfiguration('python');

  // Register LSP (Pyright by default)
  client = registerLspServer(context, {
    id: 'pyright',
    name: 'Pyright',
    languageIds: ['python'],
    command: 'pyright-langserver',
    args: ['--stdio'],
    settings: {
      'python.analysis.typeCheckingMode': config.get('analysis.typeCheckingMode', 'basic'),
      'python.analysis.autoImportCompletions': config.get('analysis.autoImportCompletions', true),
      'python.analysis.diagnosticMode': config.get('analysis.diagnosticMode', 'openFilesOnly'),
      'python.pythonPath': config.get('pythonPath', 'python3'),
    },
  });

  // Run file command
  context.subscriptions.push(
    hone.commands.registerCommand('hone.python.runFile', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor) return;

      const pythonPath = config.get<string>('pythonPath', 'python3');
      const terminal = hone.window.createTerminal('Python');
      terminal.sendText(`${pythonPath} "${editor.document.uri.fsPath}"`);
      terminal.show();
    })
  );

  // Run selection command
  context.subscriptions.push(
    hone.commands.registerCommand('hone.python.runSelection', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor) return;

      const selection = editor.selection;
      const text = selection.isEmpty
        ? editor.document.lineAt(selection.active.line).text
        : editor.document.getText(selection);

      const terminal = hone.window.getActiveTerminal() ?? hone.window.createTerminal('Python');
      terminal.sendText(text);
      terminal.show();
    })
  );

  // Select interpreter command
  context.subscriptions.push(
    hone.commands.registerCommand('hone.python.selectInterpreter', async () => {
      // Discover Python interpreters on the system
      const interpreters = await discoverPythonInterpreters();
      const selected = await hone.window.showQuickPick(
        interpreters.map((i) => ({
          label: i.version,
          description: i.path,
          detail: i.isVenv ? 'Virtual environment' : 'System',
        })),
        { placeHolder: 'Select a Python interpreter' }
      );

      if (selected) {
        await hone.workspace
          .getConfiguration('python')
          .update('pythonPath', selected.description);
        hone.window.showInformationMessage(`Python interpreter set to: ${selected.description}`);
      }
    })
  );

  // Create virtual environment command
  context.subscriptions.push(
    hone.commands.registerCommand('hone.python.createVirtualEnvironment', async () => {
      const name = await hone.window.showInputBox({
        prompt: 'Virtual environment name',
        value: '.venv',
      });
      if (!name) return;

      const pythonPath = config.get<string>('pythonPath', 'python3');
      const workspaceFolder = hone.workspace.workspaceFolders?.[0];
      if (!workspaceFolder) return;

      const terminal = hone.window.createTerminal('Python');
      terminal.sendText(`${pythonPath} -m venv ${name}`);
      terminal.show();
    })
  );

  // Restart server command
  context.subscriptions.push(
    hone.commands.registerCommand('hone.python.restartServer', async () => {
      if (client) {
        await client.restart();
        hone.window.showInformationMessage('Python Language Server restarted.');
      }
    })
  );

  // Status bar item showing current Python interpreter
  const statusItem = hone.window.createStatusBarItem(hone.StatusBarAlignment.Right, 100);
  statusItem.command = 'hone.python.selectInterpreter';
  updatePythonStatusBar(statusItem, config.get<string>('pythonPath', 'python3'));
  statusItem.show();
  context.subscriptions.push(statusItem);

  context.subscriptions.push(
    hone.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('python.pythonPath')) {
        const newPath = hone.workspace.getConfiguration('python').get<string>('pythonPath', 'python3');
        updatePythonStatusBar(statusItem, newPath);
      }
    })
  );
}

async function discoverPythonInterpreters(): Promise<
  Array<{ path: string; version: string; isVenv: boolean }>
> {
  // Extensions run under Perry with only the @honeide/api surface available
  // (no Node fs/child_process), so discovery uses hone.env — the same PATH and
  // file-existence helpers that shared/lsp-helpers.ts relies on.
  const results: Array<{ path: string; version: string; isVenv: boolean }> = [];
  const seen: Record<string, boolean> = {};

  const add = (candidate: string, isVenv: boolean): void => {
    if (!candidate || seen[candidate]) return;
    seen[candidate] = true;
    results.push({ path: candidate, version: pythonVersionLabel(candidate), isVenv });
  };

  try {
    const names = ['python3', 'python'];

    // 1. Interpreters resolvable on PATH.
    for (const name of names) {
      const resolved = hone.env.which(name);
      if (resolved) add(resolved, false);
    }

    // 2. Common system install locations.
    const commonDirs = ['/usr/bin', '/usr/local/bin', '/opt/homebrew/bin'];
    for (const dir of commonDirs) {
      for (const name of names) {
        const candidate = `${dir}/${name}`;
        if (hone.env.fileExists(candidate)) add(candidate, false);
      }
    }

    // 3. Virtual environments at each workspace root.
    const folders = hone.workspace.workspaceFolders ?? [];
    for (const folder of folders) {
      const root = folder.uri.fsPath;
      const venvPaths = [`${root}/.venv/bin/python`, `${root}/venv/bin/python`];
      for (const candidate of venvPaths) {
        if (hone.env.fileExists(candidate)) add(candidate, true);
      }
    }
  } catch {
    return results;
  }

  return results;
}

function pythonVersionLabel(execPath: string): string {
  // Best-effort label from the executable path — extensions cannot spawn a
  // process to read the real `python --version` string.
  const slash = execPath.lastIndexOf('/');
  const name = slash >= 0 ? execPath.slice(slash + 1) : execPath;
  return name.indexOf('python3') >= 0 ? 'Python 3' : 'Python';
}

function updatePythonStatusBar(item: hone.StatusBarItem, pythonPath: string): void {
  item.text = `$(symbol-misc) ${pythonPath}`;
  item.tooltip = `Python Interpreter: ${pythonPath}`;
}

export function deactivate(): void {
  client = null;
}
