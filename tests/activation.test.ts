// tests/activation.test.ts
import { describe, it, expect, vi } from 'vitest';
import { createMockApi, MockExtensionContext } from './fixtures/mock-api';

describe('Extension activation', () => {
  it('TypeScript extension activates correctly', async () => {
    const { api, context } = createMockApi();

    // Dynamic import with mocked @honeide/api
    vi.doMock('@honeide/api', () => api);
    const ext = await import('../extensions/typescript/src/index');

    ext.activate(context);

    expect(context.subscriptions.length).toBeGreaterThan(0);
    expect(api.commands.registeredCommands).toContain('hone.typescript.organizeImports');
    expect(api.commands.registeredCommands).toContain('hone.typescript.addMissingImports');
    expect(api.languages.registeredServers).toHaveLength(1);
    expect(api.languages.registeredServers[0].command).toBe('typescript-language-server');

    ext.deactivate();
  });
});
