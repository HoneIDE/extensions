import * as hone from '@honeide/api';

/**
 * Attempts to find an executable in PATH and common installation locations.
 * Returns the resolved path or null if not found.
 */
export function findExecutable(name: string, additionalPaths?: string[]): string | null {
  // Check PATH first
  const pathResult = hone.env.which(name);
  if (pathResult) return pathResult;

  // Check additional common locations
  const commonPaths = [
    `/usr/local/bin/${name}`,
    `/usr/bin/${name}`,
    `${hone.env.homeDir}/.local/bin/${name}`,
    `${hone.env.homeDir}/.cargo/bin/${name}`,
    ...(additionalPaths ?? []),
  ];

  for (const p of commonPaths) {
    if (hone.env.fileExists(p)) return p;
  }

  return null;
}

/**
 * Creates a standard LSP server registration with error handling and
 * automatic restart on crash.
 */
export function registerLspServer(
  context: hone.ExtensionContext,
  options: {
    id: string;
    name: string;
    languageIds: string[];
    command: string;
    args: string[];
    initializationOptions?: Record<string, unknown>;
    settings?: Record<string, unknown>;
    maxRestarts?: number;
  }
): hone.LanguageServerClient | null {
  const executable = findExecutable(options.command);

  if (!executable) {
    hone.window.showWarningMessage(
      `${options.name}: Could not find '${options.command}' in PATH. ` +
      `Please install it and reload, or set the path manually in settings.`
    );
    return null;
  }

  const client = hone.languages.registerLanguageServer({
    id: options.id,
    name: options.name,
    languageIds: options.languageIds,
    command: executable,
    args: options.args,
    transport: 'stdio',
    initializationOptions: options.initializationOptions ?? {},
    settings: options.settings ?? {},
    maxRestarts: options.maxRestarts ?? 5,
  });

  context.subscriptions.push(client);
  return client;
}

/**
 * Sends a custom request to the LSP server and returns the result.
 */
export async function sendLspRequest<T>(
  client: hone.LanguageServerClient,
  method: string,
  params: unknown
): Promise<T> {
  return client.sendRequest<T>(method, params);
}
