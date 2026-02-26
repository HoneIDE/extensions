import * as hone from '@honeide/api';
import { registerLspServer, sendLspRequest } from '../../shared/lsp-helpers';

let client: hone.LanguageServerClient | null = null;

export function activate(context: hone.ExtensionContext): void {
  const config = hone.workspace.getConfiguration('go');

  if (config.get<boolean>('useLanguageServer', true)) {
    client = registerLspServer(context, {
      id: 'gopls',
      name: 'gopls',
      languageIds: ['go', 'gomod'],
      command: 'gopls',
      args: ['serve'],
      initializationOptions: {
        'ui.completion.usePlaceholders': true,
        'ui.diagnostic.staticcheck': false,
        'formatting.gofumpt': false,
      },
    });
  }

  // go test
  context.subscriptions.push(
    hone.commands.registerCommand('hone.go.test', () => {
      const terminal = hone.window.createTerminal('Go');
      const flags = config.get<string[]>('testFlags', []).join(' ');
      terminal.sendText(`go test ${flags} ./...`);
      terminal.show();
    })
  );

  // go test -run <TestName>
  context.subscriptions.push(
    hone.commands.registerCommand('hone.go.testFunction', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor) return;

      const line = editor.document.lineAt(editor.selection.active.line).text;
      const match = line.match(/^func\s+(Test\w+)/);
      const testName = match ? match[1] : '';

      if (!testName) {
        hone.window.showWarningMessage('No test function found at cursor position.');
        return;
      }

      const terminal = hone.window.createTerminal('Go');
      const flags = config.get<string[]>('testFlags', []).join(' ');
      terminal.sendText(`go test ${flags} -run ${testName} ./...`);
      terminal.show();
    })
  );

  // go mod tidy
  context.subscriptions.push(
    hone.commands.registerCommand('hone.go.tidy', () => {
      const terminal = hone.window.createTerminal('Go');
      terminal.sendText('go mod tidy');
      terminal.show();
    })
  );

  // generate tests via gopls code action
  context.subscriptions.push(
    hone.commands.registerCommand('hone.go.generateTests', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor || !client) return;
      await sendLspRequest(client, 'workspace/executeCommand', {
        command: 'gopls.generate_tests',
        arguments: [{ uri: editor.document.uri.toString(), pos: editor.selection.active }],
      });
    })
  );

  // add struct tags
  context.subscriptions.push(
    hone.commands.registerCommand('hone.go.addTags', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor || !client) return;
      await sendLspRequest(client, 'workspace/executeCommand', {
        command: 'gopls.add_tags',
        arguments: [{ uri: editor.document.uri.toString(), range: editor.selection }],
      });
    })
  );

  // fill struct
  context.subscriptions.push(
    hone.commands.registerCommand('hone.go.fillStruct', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor || !client) return;
      await sendLspRequest(client, 'workspace/executeCommand', {
        command: 'gopls.fill_struct',
        arguments: [{ uri: editor.document.uri.toString(), range: editor.selection }],
      });
    })
  );

  // toggle test file
  context.subscriptions.push(
    hone.commands.registerCommand('hone.go.toggleTestFile', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor) return;

      const currentPath = editor.document.uri.fsPath;
      let targetPath: string;

      if (currentPath.endsWith('_test.go')) {
        targetPath = currentPath.replace(/_test\.go$/, '.go');
      } else if (currentPath.endsWith('.go')) {
        targetPath = currentPath.replace(/\.go$/, '_test.go');
      } else {
        return;
      }

      const targetUri = hone.Uri.file(targetPath);
      try {
        await hone.window.showTextDocument(targetUri);
      } catch {
        hone.window.showWarningMessage(`File not found: ${targetPath}`);
      }
    })
  );

  // restart server
  context.subscriptions.push(
    hone.commands.registerCommand('hone.go.restartServer', async () => {
      if (client) {
        await client.restart();
        hone.window.showInformationMessage('gopls restarted.');
      }
    })
  );

  // Status bar: Go version
  const statusItem = hone.window.createStatusBarItem(hone.StatusBarAlignment.Left, 10);
  statusItem.text = '$(symbol-misc) Go';
  statusItem.tooltip = 'Go language server';
  statusItem.show();
  context.subscriptions.push(statusItem);

  context.subscriptions.push(
    hone.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('go') && client) {
        const updated = hone.workspace.getConfiguration('go');
        client.sendNotification('workspace/didChangeConfiguration', {
          settings: { gopls: { 'ui.completion.usePlaceholders': true } },
        });
        void updated;
      }
    })
  );
}

export function deactivate(): void {
  client = null;
}
