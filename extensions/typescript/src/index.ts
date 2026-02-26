import * as hone from '@honeide/api';
import { registerLspServer, sendLspRequest } from '../../shared/lsp-helpers';

let client: hone.LanguageServerClient | null = null;

export function activate(context: hone.ExtensionContext): void {
  const config = hone.workspace.getConfiguration('typescript');

  // Register LSP
  client = registerLspServer(context, {
    id: 'typescript-language-server',
    name: 'TypeScript Language Server',
    languageIds: ['typescript', 'typescriptreact', 'javascript', 'javascriptreact'],
    command: 'typescript-language-server',
    args: ['--stdio'],
    initializationOptions: {
      preferences: {
        includeCompletionsForModuleExports:
          config.get<boolean>('suggest.includeCompletionsForModuleExports', true),
        includeCompletionsWithInsertText: true,
      },
    },
    settings: {
      'typescript.format.semicolons': config.get<string>('format.semicolons', 'insert'),
      'typescript.format.indentSize': config.get<number>('format.indentSize', 2),
    },
  });

  // Register commands
  context.subscriptions.push(
    hone.commands.registerCommand('hone.typescript.organizeImports', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor || !client) return;

      const params = {
        command: '_typescript.organizeImports',
        arguments: [{ file: editor.document.uri.toString() }],
      };
      await sendLspRequest(client, 'workspace/executeCommand', params);
    })
  );

  context.subscriptions.push(
    hone.commands.registerCommand('hone.typescript.addMissingImports', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor || !client) return;

      const params = {
        command: '_typescript.addMissingImports',
        arguments: [{ file: editor.document.uri.toString() }],
      };
      await sendLspRequest(client, 'workspace/executeCommand', params);
    })
  );

  context.subscriptions.push(
    hone.commands.registerCommand('hone.typescript.renameFile', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor) return;

      const oldUri = editor.document.uri;
      const newUri = await hone.window.showInputBox({
        prompt: 'New file name',
        value: oldUri.fsPath,
      });

      if (newUri && client) {
        await sendLspRequest(client, 'workspace/executeCommand', {
          command: '_typescript.applyRenameFile',
          arguments: [{ sourceUri: oldUri.toString(), targetUri: newUri }],
        });
      }
    })
  );

  context.subscriptions.push(
    hone.commands.registerCommand('hone.typescript.goToSourceDefinition', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor || !client) return;

      const position = editor.selection.active;
      const result = await sendLspRequest<hone.Location[]>(
        client,
        'workspace/executeCommand',
        {
          command: '_typescript.goToSourceDefinition',
          arguments: [editor.document.uri.toString(), position],
        }
      );

      if (result && result.length > 0) {
        await hone.window.showTextDocument(result[0].uri, {
          selection: result[0].range,
        });
      }
    })
  );

  context.subscriptions.push(
    hone.commands.registerCommand('hone.typescript.restartServer', async () => {
      if (client) {
        await client.restart();
        hone.window.showInformationMessage('TypeScript Language Server restarted.');
      }
    })
  );

  // React to configuration changes
  context.subscriptions.push(
    hone.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('typescript') && client) {
        const updatedConfig = hone.workspace.getConfiguration('typescript');
        client.sendNotification('workspace/didChangeConfiguration', {
          settings: {
            'typescript.format.semicolons': updatedConfig.get('format.semicolons'),
            'typescript.format.indentSize': updatedConfig.get('format.indentSize'),
          },
        });
      }
    })
  );
}

export function deactivate(): void {
  client = null;
}
