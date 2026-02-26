import * as hone from '@honeide/api';
import { registerLspServer } from '../../shared/lsp-helpers';

let tomlClient: hone.LanguageServerClient | null = null;
let yamlClient: hone.LanguageServerClient | null = null;

/** Built-in YAML schema associations */
const BUILT_IN_YAML_SCHEMAS: Record<string, string> = {
  'https://json.schemastore.org/github-workflow.json': '.github/workflows/*.yml',
  'https://json.schemastore.org/gitlab-ci.json': '.gitlab-ci.yml',
  'https://json.schemastore.org/docker-compose.json': 'docker-compose*.yml',
  'https://json.schemastore.org/mkdocs.json': 'mkdocs.yml',
  'https://json.schemastore.org/pre-commit-config.json': '.pre-commit-config.yaml',
};

/** Built-in TOML schema associations */
const BUILT_IN_TOML_SCHEMAS = [
  { name: 'Cargo.toml', fileMatch: ['Cargo.toml'], url: 'https://json.schemastore.org/cargo.json' },
  { name: 'pyproject.toml', fileMatch: ['pyproject.toml'], url: 'https://json.schemastore.org/pyproject.json' },
  { name: 'netlify.toml', fileMatch: ['netlify.toml'], url: 'https://json.schemastore.org/netlify.json' },
];

export function activate(context: hone.ExtensionContext): void {
  const config = hone.workspace.getConfiguration();
  const tomlConfig = hone.workspace.getConfiguration('toml');
  const yamlConfig = hone.workspace.getConfiguration('yaml');

  // Register Taplo for TOML
  tomlClient = registerLspServer(context, {
    id: 'taplo',
    name: 'Taplo TOML Language Server',
    languageIds: ['toml'],
    command: 'taplo',
    args: ['lsp', 'stdio'],
    initializationOptions: {
      formatter: {
        alignEntries: tomlConfig.get<boolean>('formatter.alignEntries', false),
        arrayTrailingComma: tomlConfig.get<boolean>('formatter.arrayTrailingComma', true),
        columnWidth: tomlConfig.get<number>('formatter.columnWidth', 80),
      },
    },
    settings: {
      evenBetterToml: {
        schema: {
          associations: BUILT_IN_TOML_SCHEMAS.reduce((acc, schema) => {
            for (const pattern of schema.fileMatch) {
              acc[pattern] = schema.url;
            }
            return acc;
          }, {} as Record<string, string>),
        },
      },
    },
  });

  // Register yaml-language-server for YAML
  const userYamlSchemas = yamlConfig.get<Record<string, string>>('schemas', {});
  yamlClient = registerLspServer(context, {
    id: 'yaml-language-server',
    name: 'YAML Language Server',
    languageIds: ['yaml'],
    command: 'yaml-language-server',
    args: ['--stdio'],
    settings: {
      yaml: {
        schemas: { ...BUILT_IN_YAML_SCHEMAS, ...userYamlSchemas },
        format: {
          enable: yamlConfig.get<boolean>('format.enable', true),
          singleQuote: yamlConfig.get<boolean>('format.singleQuote', false),
        },
        validate: yamlConfig.get<boolean>('validate', true),
        hover: yamlConfig.get<boolean>('hover', true),
        completion: yamlConfig.get<boolean>('completion', true),
      },
    },
  });

  // Restart TOML server
  context.subscriptions.push(
    hone.commands.registerCommand('hone.toml.restartServer', async () => {
      if (tomlClient) {
        await tomlClient.restart();
        hone.window.showInformationMessage('Taplo TOML language server restarted.');
      }
    })
  );

  // Restart YAML server
  context.subscriptions.push(
    hone.commands.registerCommand('hone.yaml.restartServer', async () => {
      if (yamlClient) {
        await yamlClient.restart();
        hone.window.showInformationMessage('YAML language server restarted.');
      }
    })
  );

  // Configuration change handler
  context.subscriptions.push(
    hone.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('toml') && tomlClient) {
        const updated = hone.workspace.getConfiguration('toml');
        tomlClient.sendNotification('workspace/didChangeConfiguration', {
          settings: {
            evenBetterToml: {
              formatter: {
                alignEntries: updated.get('formatter.alignEntries'),
                arrayTrailingComma: updated.get('formatter.arrayTrailingComma'),
                columnWidth: updated.get('formatter.columnWidth'),
              },
            },
          },
        });
      }
      if (e.affectsConfiguration('yaml') && yamlClient) {
        const updated = hone.workspace.getConfiguration('yaml');
        const updatedUserSchemas = updated.get<Record<string, string>>('schemas', {});
        yamlClient.sendNotification('workspace/didChangeConfiguration', {
          settings: {
            yaml: {
              schemas: { ...BUILT_IN_YAML_SCHEMAS, ...updatedUserSchemas },
              format: {
                enable: updated.get('format.enable'),
                singleQuote: updated.get('format.singleQuote'),
              },
              validate: updated.get('validate'),
              hover: updated.get('hover'),
              completion: updated.get('completion'),
            },
          },
        });
      }
    })
  );

  void config;
}

export function deactivate(): void {
  tomlClient = null;
  yamlClient = null;
}
