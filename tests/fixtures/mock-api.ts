/**
 * Mock implementation of @honeide/api for testing extensions.
 * Provides spy functions and state tracking for all API calls.
 */

export interface MockExtensionContext {
  subscriptions: Array<{ dispose(): void }>;
}

export interface MockApi {
  commands: {
    registerCommand: (id: string, handler: (...args: unknown[]) => unknown) => { dispose(): void };
    executeCommand: (id: string, ...args: unknown[]) => Promise<unknown>;
    registeredCommands: string[];
  };
  languages: {
    registerLanguageServer: (options: {
      id: string;
      name: string;
      languageIds: string[];
      command: string;
      args: string[];
      transport?: string;
      initializationOptions?: Record<string, unknown>;
      settings?: Record<string, unknown>;
      maxRestarts?: number;
    }) => MockLanguageServerClient;
    registeredServers: MockLanguageServerClient[];
  };
  window: {
    showInformationMessage: (message: string, ...items: string[]) => Promise<string | undefined>;
    showWarningMessage: (message: string, ...items: string[]) => Promise<string | undefined>;
    showErrorMessage: (message: string, ...items: string[]) => Promise<string | undefined>;
    showInputBox: (options?: { prompt?: string; value?: string; placeHolder?: string }) => Promise<string | undefined>;
    showQuickPick: (items: unknown[], options?: unknown) => Promise<unknown>;
    showTextDocument: (uri: unknown, options?: unknown) => Promise<unknown>;
    createStatusBarItem: (alignment: number, priority?: number) => MockStatusBarItem;
    createTerminal: (name: string) => MockTerminal;
    createWebviewPanel: (viewType: string, title: string, viewColumn: number, options?: unknown) => MockWebviewPanel;
    createTextEditorDecorationType: (options: unknown) => MockDecorationType;
    activeTextEditor: MockTextEditor | undefined;
    onDidChangeActiveTextEditor: (handler: (editor: unknown) => void) => { dispose(): void };
    onDidChangeTextEditorSelection: (handler: (e: unknown) => void) => { dispose(): void };
    getActiveTerminal: () => MockTerminal | undefined;
    createdStatusBarItems: MockStatusBarItem[];
    createdTerminals: MockTerminal[];
  };
  workspace: {
    getConfiguration: (section?: string) => MockConfiguration;
    onDidChangeConfiguration: (handler: (e: { affectsConfiguration(key: string): boolean }) => void) => { dispose(): void };
    onDidSaveTextDocument: (handler: (doc: unknown) => void) => { dispose(): void };
    onDidChangeTextDocument: (handler: (e: unknown) => void) => { dispose(): void };
    workspaceFolders: Array<{ uri: { fsPath: string; toString(): string } }> | undefined;
    openTextDocument: (options: unknown) => Promise<unknown>;
  };
  git: {
    getRepository: (uri: unknown) => MockGitRepository | null;
    blame: (uri: unknown) => Promise<{ lines: Array<{ author: string; date: string; message: string; hash: string }> } | null>;
    onDidChangeRepository: (handler: () => void) => { dispose(): void };
  };
  env: {
    which: (name: string) => string | null;
    homeDir: string;
    fileExists: (path: string) => boolean;
    openExternal: (uri: unknown) => void;
  };
  Uri: {
    parse: (str: string) => { toString(): string; fsPath: string };
    file: (path: string) => { toString(): string; fsPath: string };
  };
  Range: new (start: unknown, end: unknown) => unknown;
  Position: new (line: number, character: number) => { line: number; character: number };
  Selection: new (anchor: unknown, active: unknown) => unknown;
  Location: new (uri: unknown, range: unknown) => unknown;
  StatusBarAlignment: { Left: 1; Right: 2 };
  ViewColumn: { Active: -1; Beside: -2; One: 1; Two: 2; Three: 3 };
}

export interface MockLanguageServerClient {
  id: string;
  command: string;
  args: string[];
  languageIds: string[];
  restart: () => Promise<void>;
  sendRequest: <T>(method: string, params: unknown) => Promise<T>;
  sendNotification: (method: string, params: unknown) => void;
  dispose: () => void;
}

export interface MockStatusBarItem {
  text: string;
  tooltip: string;
  command: string | undefined;
  isVisible: boolean;
  show: () => void;
  hide: () => void;
  dispose: () => void;
}

export interface MockTerminal {
  name: string;
  sentText: string[];
  isVisible: boolean;
  sendText: (text: string) => void;
  show: () => void;
  dispose: () => void;
}

export interface MockWebviewPanel {
  viewType: string;
  title: string;
  webview: { html: string; onDidReceiveMessage: (handler: (msg: unknown) => void) => void };
  onDidDispose: (handler: () => void) => void;
  reveal: (viewColumn: number) => void;
  dispose: () => void;
}

export interface MockDecorationType {
  key: string;
  dispose: () => void;
}

export interface MockTextEditor {
  document: {
    uri: { toString(): string; fsPath: string; path: string };
    getText: (range?: unknown) => string;
    lineAt: (line: number) => { text: string };
    positionAt: (offset: number) => { line: number; character: number };
    offsetAt: (position: { line: number; character: number }) => number;
    languageId: string;
  };
  selection: {
    active: { line: number; character: number };
    isEmpty: boolean;
    start: { line: number; character: number };
    end: { line: number; character: number };
  };
  setDecorations: (decorationType: unknown, decorations: unknown[]) => void;
  edit: (callback: (editBuilder: unknown) => void) => Promise<boolean>;
}

export interface MockGitRepository {
  add: (uris: unknown[]) => Promise<void>;
  revert: (uris: unknown[]) => Promise<void>;
  commit: (message: string) => Promise<void>;
  push: () => Promise<void>;
  pull: () => Promise<void>;
  fetch: () => Promise<void>;
  getStatus: () => Promise<{ modified: unknown[]; added: unknown[]; deleted: unknown[]; untracked: unknown[] }>;
  getHEAD: () => Promise<{ name: string; commit: string }>;
  getBranches: (options?: unknown) => Promise<Array<{ name: string; commit: string }>>;
  log: (options?: { maxEntries?: number; path?: string }) => Promise<Array<{ hash: string; message: string; authorName: string; authorDate: string }>>;
  createBranch: (name: string, checkout: boolean) => Promise<void>;
  checkout: (ref: string) => Promise<void>;
  deleteBranch: (name: string) => Promise<void>;
  createStash: (message?: string) => Promise<void>;
  popStash: () => Promise<void>;
  getTrackingBranch: () => Promise<{ name: string; ahead: number; behind: number } | null>;
}

export interface MockConfiguration {
  get<T>(key: string, defaultValue?: T): T;
  update(key: string, value: unknown): Promise<void>;
}

export function createMockConfiguration(defaults: Record<string, unknown> = {}): MockConfiguration {
  const values = new Map<string, unknown>(Object.entries(defaults));
  return {
    get<T>(key: string, defaultValue?: T): T {
      return (values.has(key) ? values.get(key) : defaultValue) as T;
    },
    async update(key: string, value: unknown): Promise<void> {
      values.set(key, value);
    },
  };
}

export function createMockApi(options: {
  executablesOnPath?: string[];
  configuration?: Record<string, unknown>;
  activeEditor?: MockTextEditor;
} = {}): { api: MockApi; context: MockExtensionContext } {
  const context: MockExtensionContext = { subscriptions: [] };

  const registeredServers: MockLanguageServerClient[] = [];
  const registeredCommands = new Map<string, (...args: unknown[]) => unknown>();
  const createdStatusBarItems: MockStatusBarItem[] = [];
  const createdTerminals: MockTerminal[] = [];

  const api: MockApi = {
    commands: {
      registerCommand(id: string, handler: (...args: unknown[]) => unknown) {
        registeredCommands.set(id, handler);
        return { dispose: () => registeredCommands.delete(id) };
      },
      async executeCommand(id: string, ...args: unknown[]) {
        const handler = registeredCommands.get(id);
        if (handler) return handler(...args);
        return undefined;
      },
      get registeredCommands() {
        return [...registeredCommands.keys()];
      },
    },
    languages: {
      registerLanguageServer(opts) {
        const client: MockLanguageServerClient = {
          id: opts.id,
          command: opts.command,
          args: opts.args,
          languageIds: opts.languageIds,
          restart: async () => {},
          sendRequest: async <T>(_method: string, _params: unknown) => ({} as T),
          sendNotification: () => {},
          dispose: () => {},
        };
        registeredServers.push(client);
        return client;
      },
      get registeredServers() {
        return registeredServers;
      },
    },
    window: {
      showInformationMessage: async () => undefined,
      showWarningMessage: async () => undefined,
      showErrorMessage: async () => undefined,
      showInputBox: async () => undefined,
      showQuickPick: async () => undefined,
      showTextDocument: async () => undefined,
      createStatusBarItem(_alignment, _priority) {
        const item: MockStatusBarItem = {
          text: '',
          tooltip: '',
          command: undefined,
          isVisible: false,
          show() { this.isVisible = true; },
          hide() { this.isVisible = false; },
          dispose() {},
        };
        createdStatusBarItems.push(item);
        return item;
      },
      createTerminal(name) {
        const terminal: MockTerminal = {
          name,
          sentText: [],
          isVisible: false,
          sendText(text) { this.sentText.push(text); },
          show() { this.isVisible = true; },
          dispose() {},
        };
        createdTerminals.push(terminal);
        return terminal;
      },
      createWebviewPanel(viewType, title, _viewColumn, _options): MockWebviewPanel {
        return {
          viewType,
          title,
          webview: {
            html: '',
            onDidReceiveMessage: () => {},
          },
          onDidDispose: () => {},
          reveal: () => {},
          dispose: () => {},
        };
      },
      createTextEditorDecorationType(_opts): MockDecorationType {
        return { key: Math.random().toString(36), dispose() {} };
      },
      activeTextEditor: options.activeEditor,
      onDidChangeActiveTextEditor: () => ({ dispose: () => {} }),
      onDidChangeTextEditorSelection: () => ({ dispose: () => {} }),
      getActiveTerminal: () => undefined,
      get createdStatusBarItems() { return createdStatusBarItems; },
      get createdTerminals() { return createdTerminals; },
    },
    workspace: {
      getConfiguration(section?: string) {
        const config = options.configuration ?? {};
        if (!section) return createMockConfiguration(config);
        const prefix = section + '.';
        const sectionDefaults: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(config)) {
          if (key.startsWith(prefix)) {
            sectionDefaults[key.slice(prefix.length)] = value;
          }
        }
        return createMockConfiguration(sectionDefaults);
      },
      onDidChangeConfiguration: () => ({ dispose: () => {} }),
      onDidSaveTextDocument: () => ({ dispose: () => {} }),
      onDidChangeTextDocument: () => ({ dispose: () => {} }),
      workspaceFolders: [{ uri: { fsPath: '/workspace', toString: () => 'file:///workspace' } }],
      openTextDocument: async () => ({}),
    },
    git: {
      getRepository: () => null,
      blame: async () => null,
      onDidChangeRepository: () => ({ dispose: () => {} }),
    },
    env: {
      which(name) {
        if (options.executablesOnPath?.includes(name)) return `/usr/bin/${name}`;
        return null;
      },
      homeDir: '/home/user',
      fileExists: () => false,
      openExternal: () => {},
    },
    Uri: {
      parse: (str) => ({ toString: () => str, fsPath: str }),
      file: (path) => ({ toString: () => `file://${path}`, fsPath: path }),
    },
    Range: class {
      constructor(public start: unknown, public end: unknown) {}
    } as unknown as MockApi['Range'],
    Position: class {
      constructor(public line: number, public character: number) {}
    } as unknown as MockApi['Position'],
    Selection: class {
      constructor(public anchor: unknown, public active: unknown) {}
    } as unknown as MockApi['Selection'],
    Location: class {
      constructor(public uri: unknown, public range: unknown) {}
    } as unknown as MockApi['Location'],
    StatusBarAlignment: { Left: 1, Right: 2 },
    ViewColumn: { Active: -1, Beside: -2, One: 1, Two: 2, Three: 3 },
  };

  return { api, context };
}
