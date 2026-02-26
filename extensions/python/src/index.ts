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
  // Implementation: search PATH, common locations, .venv directories
  // Return list of discovered interpreters
  return [];
}

function updatePythonStatusBar(item: hone.StatusBarItem, pythonPath: string): void {
  item.text = `$(symbol-misc) ${pythonPath}`;
  item.tooltip = `Python Interpreter: ${pythonPath}`;
}

export function deactivate(): void {
  client = null;
}
