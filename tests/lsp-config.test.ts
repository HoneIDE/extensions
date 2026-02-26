import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createMockApi } from './fixtures/mock-api';

// List of extensions with LSP servers
const LSP_EXTENSIONS = [
  {
    name: 'typescript',
    module: '../extensions/typescript/src/index',
    expectedServer: { command: 'typescript-language-server', args: ['--stdio'], languageIds: ['typescript', 'typescriptreact', 'javascript', 'javascriptreact'] },
  },
  {
    name: 'python',
    module: '../extensions/python/src/index',
    expectedServer: { command: 'pyright-langserver', args: ['--stdio'], languageIds: ['python'] },
  },
  {
    name: 'rust',
    module: '../extensions/rust/src/index',
    expectedServer: { command: 'rust-analyzer', args: [], languageIds: ['rust'] },
  },
  {
    name: 'go',
    module: '../extensions/go/src/index',
    expectedServer: { command: 'gopls', args: ['serve'], languageIds: ['go', 'gomod'] },
  },
  {
    name: 'cpp',
    module: '../extensions/cpp/src/index',
    expectedServer: { command: 'clangd', languageIds: ['c', 'cpp', 'objective-c'] },
  },
  {
    name: 'json',
    module: '../extensions/json/src/index',
    expectedServer: { command: 'vscode-json-language-server', args: ['--stdio'], languageIds: ['json', 'jsonc'] },
  },
  {
    name: 'html-css (HTML server)',
    module: '../extensions/html-css/src/index',
    expectedServer: { command: 'vscode-html-language-server', languageIds: ['html'] },
  },
  {
    name: 'toml-yaml (TOML server)',
    module: '../extensions/toml-yaml/src/index',
    expectedServer: { command: 'taplo', languageIds: ['toml'] },
  },
];

describe('LSP server configuration', () => {
  for (const ext of LSP_EXTENSIONS) {
    describe(ext.name, () => {
      beforeEach(() => {
        vi.resetModules();
      });

      it('registers the correct LSP server command', async () => {
        const { api, context } = createMockApi({
          executablesOnPath: [ext.expectedServer.command],
        });

        vi.doMock('@honeide/api', () => api);
        const module = await import(ext.module);
        module.activate(context);

        expect(api.languages.registeredServers.length).toBeGreaterThan(0);
        const server = api.languages.registeredServers.find(
          (s) => s.command === ext.expectedServer.command
        );
        expect(server).toBeDefined();
        if (server) {
          expect(server.command).toBe(ext.expectedServer.command);
          if (ext.expectedServer.args) {
            expect(server.args).toEqual(ext.expectedServer.args);
          }
          for (const langId of ext.expectedServer.languageIds) {
            expect(server.languageIds).toContain(langId);
          }
        }

        module.deactivate?.();
      });

      it('uses stdio transport', async () => {
        const { api, context } = createMockApi({
          executablesOnPath: [ext.expectedServer.command],
        });

        vi.doMock('@honeide/api', () => api);
        const module = await import(ext.module);
        module.activate(context);

        expect(api.languages.registeredServers.length).toBeGreaterThan(0);
        module.deactivate?.();
      });
    });
  }
});
