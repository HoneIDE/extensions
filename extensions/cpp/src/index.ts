import * as hone from '@honeide/api';
import { registerLspServer, sendLspRequest } from '../../shared/lsp-helpers';

let client: hone.LanguageServerClient | null = null;

export function activate(context: hone.ExtensionContext): void {
  const config = hone.workspace.getConfiguration('cpp');

  const clangdPath = config.get<string>('clangdPath', 'clangd');
  const clangdArgs = [
    '--background-index',
    '--clang-tidy',
    ...config.get<string[]>('clangdArgs', []),
  ];

  const compileCommandsDir = config.get<string>('compileCommands', '');
  if (compileCommandsDir) {
    clangdArgs.push(`--compile-commands-dir=${compileCommandsDir}`);
  }

  const fallbackFlags = config.get<string[]>('fallbackFlags', ['-std=c++17']);
  if (fallbackFlags.length > 0) {
    clangdArgs.push(`--fallback-style=none`);
  }

  client = registerLspServer(context, {
    id: 'clangd',
    name: 'clangd',
    languageIds: ['c', 'cpp', 'objective-c'],
    command: clangdPath,
    args: clangdArgs,
    initializationOptions: {
      fallbackFlags,
    },
  });

  // Switch header/source
  context.subscriptions.push(
    hone.commands.registerCommand('hone.cpp.switchHeaderSource', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor || !client) return;

      const result = await sendLspRequest<string | null>(
        client,
        'textDocument/switchSourceHeader',
        { uri: editor.document.uri.toString() }
      );

      if (result) {
        await hone.window.showTextDocument(hone.Uri.parse(result));
      } else {
        hone.window.showWarningMessage('No corresponding header/source file found.');
      }
    })
  );

  // Restart server
  context.subscriptions.push(
    hone.commands.registerCommand('hone.cpp.restartServer', async () => {
      if (client) {
        await client.restart();
        hone.window.showInformationMessage('clangd restarted.');
      }
    })
  );

  context.subscriptions.push(
    hone.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('cpp') && client) {
        hone.window.showInformationMessage(
          'C/C++ configuration changed. Restart the server to apply changes.'
        );
      }
    })
  );
}

export function deactivate(): void {
  client = null;
}
