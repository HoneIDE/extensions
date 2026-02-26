# CLAUDE.md — Hone Extensions

This file provides Claude with essential context for working in this repository.

---

## What This Repo Is

`hone-extensions` is the collection of **11 built-in extensions** that ship with every Hone IDE installation. Each extension is a self-contained TypeScript package compiled by Perry (Hone's TypeScript-to-native compiler) into a dynamic library loaded at runtime by `hone-core`'s extension host.

---

## Repository Structure

```
hone-extensions/
├── extensions/          # One subdirectory per extension
│   ├── typescript/
│   ├── python/
│   ├── rust/
│   ├── go/
│   ├── cpp/
│   ├── html-css/
│   ├── json/
│   ├── markdown/
│   ├── git/
│   ├── docker/
│   └── toml-yaml/
├── shared/
│   └── lsp-helpers.ts   # Shared LSP utilities (compiled into each extension, NOT a shared library)
├── tests/               # Vitest test suite
│   └── fixtures/
│       └── mock-api.ts  # Mock @honeide/api for unit tests
├── scripts/
│   ├── build-all.sh     # Compile all extensions via Perry
│   ├── validate-manifests.ts  # Validate hone-extension.json files
│   └── bundle.sh        # Bundle into IDE binary
├── package.json
├── tsconfig.base.json   # Shared TS config — all extensions extend this
├── perry.config.json
└── PROJECT_PLAN.md      # Full specification document
```

### Per-Extension Structure

Every extension follows the same layout:

```
extensions/<name>/
├── hone-extension.json       # Manifest (required)
├── src/
│   └── index.ts              # activate() / deactivate() entry point
├── snippets/                 # Optional snippet JSON files
├── language-configuration.json  # Optional bracket/comment config
├── tsconfig.json             # Extends ../../tsconfig.base.json
└── dist/                     # Perry build output (gitignored)
```

---

## Critical Rules (Never Break These)

1. **Extensions import ONLY `@honeide/api`.** No Node.js APIs (`fs`, `path`, `child_process`), no third-party npm packages, no imports from other extensions or `hone-core`.

2. **No dynamic imports.** All code must be statically analyzable by Perry. No `require()`, no `import()`.

3. **No cross-extension imports.** Each extension is fully independent.

4. **`shared/lsp-helpers.ts` is compiled into each extension that uses it** — it is not a shared library at runtime. Treat it like inline code.

5. **All command IDs follow `hone.<extension>.<command>` convention** (e.g., `hone.typescript.organizeImports`).

6. **All `activate()` functions must push every disposable into `context.subscriptions`.** This ensures proper cleanup on deactivation.

---

## The `@honeide/api` Surface

The extension API is the sole way extensions interact with the IDE. Key namespaces:

| Namespace | Purpose |
|-----------|---------|
| `hone.commands` | Register/execute commands |
| `hone.languages` | Register LSP servers, language features |
| `hone.window` | Editors, terminals, status bar, webviews, messages |
| `hone.workspace` | Configuration, file events, workspace folders |
| `hone.git` | Git repository access (blame, status, log, branches) |
| `hone.env` | PATH lookup, file existence, open URLs |
| `hone.Uri` | URI construction/parsing |

Key types: `ExtensionContext`, `LanguageServerClient`, `StatusBarItem`, `TextEditor`, `WebviewPanel`, `DecorationOptions`.

---

## Extension Manifest (`hone-extension.json`)

Required fields: `id`, `name`, `version`, `publisher`, `main`, `engines`, `activationEvents`.

Common `activationEvents`:
- `"onLanguage:<languageId>"` — when a file of this language is opened
- `"workspaceContains:<glob>"` — when the workspace matches a glob
- `"onCommand:<commandId>"` — when a command is invoked
- `"*"` — on startup (use sparingly)

---

## Standard `src/index.ts` Pattern

```typescript
import * as hone from '@honeide/api';
import { registerLspServer } from '../../shared/lsp-helpers';

let client: hone.LanguageServerClient | null = null;

export function activate(context: hone.ExtensionContext): void {
  const config = hone.workspace.getConfiguration('extensionName');

  // 1. Register LSP server (if applicable)
  client = registerLspServer(context, { ... });

  // 2. Register commands — always push to context.subscriptions
  context.subscriptions.push(
    hone.commands.registerCommand('hone.ext.command', async () => { ... })
  );

  // 3. Subscribe to configuration changes
  context.subscriptions.push(
    hone.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('extensionName') && client) {
        client.sendNotification('workspace/didChangeConfiguration', { settings: { ... } });
      }
    })
  );
}

export function deactivate(): void {
  client = null;
}
```

---

## The Git Extension is Special

The `git` extension is the most complex — it spans multiple source files:

- `src/index.ts` — command registration, auto-fetch
- `src/blame.ts` — inline blame annotations via text decorations
- `src/statusbar.ts` — branch name + sync state in the status bar
- `src/graph.ts` — webview-based git graph visualization

It uses `hone.git.*` APIs (not an LSP server) and requires `hone-core`'s Git client API to be stable.

---

## Shared LSP Helpers

`shared/lsp-helpers.ts` exports three functions:

- **`findExecutable(name, additionalPaths?)`** — searches PATH and common installation locations
- **`registerLspServer(context, options)`** — wraps `hone.languages.registerLanguageServer` with executable detection and a user-facing warning if the server is not found; pushes the client to `context.subscriptions`
- **`sendLspRequest<T>(client, method, params)`** — thin generic wrapper around `client.sendRequest`

Import as: `import { registerLspServer, sendLspRequest } from '../../shared/lsp-helpers';`

---

## Testing

Tests use Vitest and the mock API in `tests/fixtures/mock-api.ts`.

```bash
npm test          # Run all tests once
npm run test:watch  # Watch mode
```

Key test files:
- `tests/manifest-validation.test.ts` — validates every `hone-extension.json`
- `tests/activation.test.ts` — smoke-tests `activate()` with mock API
- `tests/lsp-config.test.ts` — verifies LSP server command/args/languageIds
- `tests/snippets.test.ts` — validates all snippet JSON files

The `createMockApi()` function in `tests/fixtures/mock-api.ts` returns `{ api, context }` where `api` is a fully spy-able mock of `@honeide/api`.

To test a specific extension:
```typescript
const { api, context } = createMockApi({ executablesOnPath: ['typescript-language-server'] });
vi.doMock('@honeide/api', () => api);
const ext = await import('../extensions/typescript/src/index');
ext.activate(context);
// assert on api.commands.registeredCommands, api.languages.registeredServers, etc.
```

---

## Build

```bash
npm run build     # Compile all extensions via Perry (scripts/build-all.sh)
npm run validate  # Validate all manifests (scripts/validate-manifests.ts)
npm run bundle    # Bundle compiled extensions into IDE binary
npm run typecheck # TypeScript type-check without emitting
```

Build output goes to `dist/<extension-name>/` (not committed).

---

## Adding a New Extension

1. Create `extensions/<name>/` with the standard structure
2. Write `hone-extension.json` — follow the manifest schema in `PROJECT_PLAN.md` section 4.1
3. Write `src/index.ts` — export `activate(context)` and `deactivate()`
4. Write `tsconfig.json` extending `../../tsconfig.base.json`
5. Add snippet and language configuration files as needed
6. Run `npm run validate` to confirm the manifest is valid
7. Add activation and LSP config tests

---

## Phased Development Plan

Refer to `PROJECT_PLAN.md` section 8 for the full milestone plan. In summary:

- **Phase 1** (TypeScript, JSON, Markdown) — dogfood Hone on this repo
- **Phase 2** (Python, Rust, Go) — popular language support
- **Phase 3** (HTML/CSS, C++, Docker, TOML/YAML) — additional languages
- **Phase 4** (Git) — full SCM integration
- **Phase 5** — polish, testing, performance
