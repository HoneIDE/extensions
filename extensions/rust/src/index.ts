import * as hone from '@honeide/api';
import { registerLspServer, sendLspRequest } from '../../shared/lsp-helpers';

let client: hone.LanguageServerClient | null = null;

export function activate(context: hone.ExtensionContext): void {
  const config = hone.workspace.getConfiguration('rust');

  // Register rust-analyzer LSP
  client = registerLspServer(context, {
    id: 'rust-analyzer',
    name: 'rust-analyzer',
    languageIds: ['rust'],
    command: 'rust-analyzer',
    args: [],
    initializationOptions: {
      checkOnSave: {
        command: config.get<string>('checkOnSave.command', 'check'),
      },
      cargo: {
        features: config.get<string[]>('cargo.features', []),
        allFeatures: config.get<boolean>('cargo.allFeatures', false),
      },
      procMacro: {
        enable: config.get<boolean>('procMacro.enable', true),
      },
      inlayHints: {
        typeHints: { enable: config.get<boolean>('inlayHints.typeHints.enable', true) },
        parameterHints: { enable: config.get<boolean>('inlayHints.parameterHints.enable', true) },
        chainingHints: { enable: config.get<boolean>('inlayHints.chainingHints.enable', true) },
      },
    },
  });

  // cargo run
  context.subscriptions.push(
    hone.commands.registerCommand('hone.rust.run', () => {
      const terminal = hone.window.createTerminal('Rust');
      terminal.sendText('cargo run');
      terminal.show();
    })
  );

  // cargo check
  context.subscriptions.push(
    hone.commands.registerCommand('hone.rust.check', () => {
      const terminal = hone.window.createTerminal('Rust');
      terminal.sendText('cargo check');
      terminal.show();
    })
  );

  // cargo test
  context.subscriptions.push(
    hone.commands.registerCommand('hone.rust.test', () => {
      const terminal = hone.window.createTerminal('Rust');
      terminal.sendText('cargo test');
      terminal.show();
    })
  );

  // expand macro
  context.subscriptions.push(
    hone.commands.registerCommand('hone.rust.expandMacro', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor || !client) return;
      const result = await sendLspRequest<{ name: string; expansion: string }>(
        client,
        'rust-analyzer/expandMacro',
        {
          textDocument: { uri: editor.document.uri.toString() },
          position: editor.selection.active,
        }
      );
      if (result) {
        const doc = await hone.workspace.openTextDocument({
          content: result.expansion,
          language: 'rust',
        });
        await hone.window.showTextDocument(doc, { viewColumn: hone.ViewColumn.Beside });
      }
    })
  );

  // view HIR
  context.subscriptions.push(
    hone.commands.registerCommand('hone.rust.viewHir', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor || !client) return;
      const result = await sendLspRequest<string>(
        client,
        'rust-analyzer/viewHir',
        {
          textDocument: { uri: editor.document.uri.toString() },
          position: editor.selection.active,
        }
      );
      if (result) {
        const doc = await hone.workspace.openTextDocument({ content: result, language: 'plaintext' });
        await hone.window.showTextDocument(doc, { viewColumn: hone.ViewColumn.Beside });
      }
    })
  );

  // open docs.rs
  context.subscriptions.push(
    hone.commands.registerCommand('hone.rust.openDocs', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor || !client) return;
      const result = await sendLspRequest<string | null>(
        client,
        'rust-analyzer/openCargoToml',
        {
          textDocument: { uri: editor.document.uri.toString() },
        }
      );
      if (result) {
        hone.env.openExternal(hone.Uri.parse(result));
      }
    })
  );

  // parent module
  context.subscriptions.push(
    hone.commands.registerCommand('hone.rust.parentModule', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor || !client) return;
      const locations = await sendLspRequest<hone.Location[]>(
        client,
        'experimental/parentModule',
        {
          textDocument: { uri: editor.document.uri.toString() },
          position: editor.selection.active,
        }
      );
      if (locations && locations.length > 0) {
        await hone.window.showTextDocument(locations[0].uri, { selection: locations[0].range });
      }
    })
  );

  // matching brace
  context.subscriptions.push(
    hone.commands.registerCommand('hone.rust.matchingBrace', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor || !client) return;
      const positions = await sendLspRequest<hone.Position[]>(
        client,
        'experimental/matchingBrace',
        {
          textDocument: { uri: editor.document.uri.toString() },
          positions: [editor.selection.active],
        }
      );
      if (positions && positions.length > 0) {
        editor.selection = new hone.Selection(positions[0], positions[0]);
      }
    })
  );

  // restart server
  context.subscriptions.push(
    hone.commands.registerCommand('hone.rust.restartServer', async () => {
      if (client) {
        await client.restart();
        hone.window.showInformationMessage('rust-analyzer restarted.');
      }
    })
  );

  // Status bar: toolchain indicator
  const statusItem = hone.window.createStatusBarItem(hone.StatusBarAlignment.Left, 10);
  statusItem.text = '$(tools) rust';
  statusItem.tooltip = 'Rust toolchain';
  statusItem.show();
  context.subscriptions.push(statusItem);

  context.subscriptions.push(
    hone.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('rust') && client) {
        const updated = hone.workspace.getConfiguration('rust');
        client.sendNotification('workspace/didChangeConfiguration', {
          settings: {
            'rust-analyzer': {
              checkOnSave: { command: updated.get('checkOnSave.command') },
              cargo: {
                features: updated.get('cargo.features'),
                allFeatures: updated.get('cargo.allFeatures'),
              },
            },
          },
        });
      }
    })
  );
}

export function deactivate(): void {
  client = null;
}
