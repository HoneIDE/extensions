import * as hone from '@honeide/api';
import { registerLspServer } from '../../shared/lsp-helpers';

let client: hone.LanguageServerClient | null = null;

/** Built-in schema associations shipped with the JSON extension */
const BUILT_IN_SCHEMAS = [
  { fileMatch: ['package.json'], url: 'https://json.schemastore.org/package.json' },
  { fileMatch: ['tsconfig.json', 'tsconfig.*.json'], url: 'https://json.schemastore.org/tsconfig.json' },
  { fileMatch: ['.eslintrc.json', '.eslintrc'], url: 'https://json.schemastore.org/eslintrc.json' },
  { fileMatch: ['.prettierrc', '.prettierrc.json'], url: 'https://json.schemastore.org/prettierrc.json' },
  { fileMatch: ['hone-extension.json'], url: 'https://honeide.dev/schemas/hone-extension.schema.json' },
  { fileMatch: ['perry.config.json'], url: 'https://honeide.dev/schemas/perry.config.schema.json' },
  { fileMatch: ['*.schema.json'], url: 'http://json-schema.org/draft-07/schema#' },
];

export function activate(context: hone.ExtensionContext): void {
  const config = hone.workspace.getConfiguration('json');
  const userSchemas = config.get<Array<{ fileMatch: string[]; url: string }>>('schemas', []);

  client = registerLspServer(context, {
    id: 'vscode-json-language-server',
    name: 'JSON Language Server',
    languageIds: ['json', 'jsonc'],
    command: 'vscode-json-language-server',
    args: ['--stdio'],
    initializationOptions: {
      provideFormatter: true,
      handledSchemaProtocols: ['file', 'http', 'https'],
    },
    settings: {
      json: {
        schemas: [...BUILT_IN_SCHEMAS, ...userSchemas],
        format: { enable: config.get<boolean>('format.enable', true) },
        validate: { enable: config.get<boolean>('validate.enable', true) },
        schemaDownload: { enable: config.get<boolean>('schemaDownload.enable', true) },
      },
    },
  });

  // Sort keys command
  context.subscriptions.push(
    hone.commands.registerCommand('hone.json.sortKeys', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor) return;

      try {
        const text = editor.document.getText();
        const parsed = JSON.parse(text);
        const sorted = sortObjectKeys(parsed);
        const formatted = JSON.stringify(sorted, null, 2);

        await editor.edit((editBuilder) => {
          const fullRange = new hone.Range(
            editor.document.positionAt(0),
            editor.document.positionAt(text.length)
          );
          editBuilder.replace(fullRange, formatted);
        });
      } catch {
        hone.window.showErrorMessage('Failed to sort JSON keys: document is not valid JSON.');
      }
    })
  );

  // Format document command
  context.subscriptions.push(
    hone.commands.registerCommand('hone.json.formatDocument', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor) return;

      try {
        const text = editor.document.getText();
        const parsed = JSON.parse(text);
        const formatted = JSON.stringify(parsed, null, 2);

        await editor.edit((editBuilder) => {
          const fullRange = new hone.Range(
            editor.document.positionAt(0),
            editor.document.positionAt(text.length)
          );
          editBuilder.replace(fullRange, formatted);
        });
      } catch {
        hone.window.showErrorMessage('Failed to format JSON: document is not valid JSON.');
      }
    })
  );

  // Minify command
  context.subscriptions.push(
    hone.commands.registerCommand('hone.json.minify', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor) return;

      try {
        const text = editor.document.getText();
        const parsed = JSON.parse(text);
        const minified = JSON.stringify(parsed);

        await editor.edit((editBuilder) => {
          const fullRange = new hone.Range(
            editor.document.positionAt(0),
            editor.document.positionAt(text.length)
          );
          editBuilder.replace(fullRange, minified);
        });
      } catch {
        hone.window.showErrorMessage('Failed to minify JSON: document is not valid JSON.');
      }
    })
  );

  context.subscriptions.push(
    hone.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('json') && client) {
        const updated = hone.workspace.getConfiguration('json');
        const updatedUserSchemas = updated.get<Array<{ fileMatch: string[]; url: string }>>('schemas', []);
        client.sendNotification('workspace/didChangeConfiguration', {
          settings: {
            json: {
              schemas: [...BUILT_IN_SCHEMAS, ...updatedUserSchemas],
              format: { enable: updated.get('format.enable') },
              validate: { enable: updated.get('validate.enable') },
            },
          },
        });
      }
    })
  );
}

function sortObjectKeys(obj: unknown): unknown {
  if (Array.isArray(obj)) {
    return obj.map(sortObjectKeys);
  }
  if (obj !== null && typeof obj === 'object') {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(obj as Record<string, unknown>).sort()) {
      sorted[key] = sortObjectKeys((obj as Record<string, unknown>)[key]);
    }
    return sorted;
  }
  return obj;
}

export function deactivate(): void {
  client = null;
}
