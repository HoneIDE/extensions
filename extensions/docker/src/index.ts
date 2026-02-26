import * as hone from '@honeide/api';
import { registerLspServer } from '../../shared/lsp-helpers';

let client: hone.LanguageServerClient | null = null;

export function activate(context: hone.ExtensionContext): void {
  const config = hone.workspace.getConfiguration('docker');
  const dockerPath = config.get<string>('dockerPath', 'docker');
  const composeCommand = config.get<string>('composeCommand', 'docker compose');

  client = registerLspServer(context, {
    id: 'dockerfile-language-server',
    name: 'Dockerfile Language Server',
    languageIds: ['dockerfile'],
    command: 'dockerfile-language-server-nodejs',
    args: ['--stdio'],
    initializationOptions: {},
  });

  // Build image from current Dockerfile
  context.subscriptions.push(
    hone.commands.registerCommand('hone.docker.buildImage', async () => {
      const editor = hone.window.activeTextEditor;
      const workspaceFolder = hone.workspace.workspaceFolders?.[0];
      if (!workspaceFolder) {
        hone.window.showWarningMessage('No workspace folder open.');
        return;
      }

      const imageName = await hone.window.showInputBox({
        prompt: 'Enter image name:tag',
        placeHolder: 'myapp:latest',
      });
      if (!imageName) return;

      const defaultBuildArgs = config.get<Record<string, string>>('defaultBuildArgs', {});
      const buildArgFlags = Object.entries(defaultBuildArgs)
        .map(([k, v]) => `--build-arg ${k}=${v}`)
        .join(' ');

      const dockerfilePath = editor?.document.uri.fsPath ?? 'Dockerfile';
      const terminal = hone.window.createTerminal('Docker');
      terminal.sendText(
        `${dockerPath} build ${buildArgFlags} -f "${dockerfilePath}" -t ${imageName} "${workspaceFolder.uri.fsPath}"`
      );
      terminal.show();
    })
  );

  // Run a container from built image
  context.subscriptions.push(
    hone.commands.registerCommand('hone.docker.runContainer', async () => {
      const imageName = await hone.window.showInputBox({
        prompt: 'Enter image name to run',
        placeHolder: 'myapp:latest',
      });
      if (!imageName) return;

      const terminal = hone.window.createTerminal('Docker');
      terminal.sendText(`${dockerPath} run --rm -it ${imageName}`);
      terminal.show();
    })
  );

  // docker compose up
  context.subscriptions.push(
    hone.commands.registerCommand('hone.docker.composeUp', () => {
      const terminal = hone.window.createTerminal('Docker');
      terminal.sendText(`${composeCommand} up`);
      terminal.show();
    })
  );

  // docker compose down
  context.subscriptions.push(
    hone.commands.registerCommand('hone.docker.composeDown', () => {
      const terminal = hone.window.createTerminal('Docker');
      terminal.sendText(`${composeCommand} down`);
      terminal.show();
    })
  );

  // Restart language server
  context.subscriptions.push(
    hone.commands.registerCommand('hone.docker.restartServer', async () => {
      if (client) {
        await client.restart();
        hone.window.showInformationMessage('Dockerfile language server restarted.');
      }
    })
  );

  context.subscriptions.push(
    hone.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('docker') && client) {
        const updated = hone.workspace.getConfiguration('docker');
        client.sendNotification('workspace/didChangeConfiguration', {
          settings: { docker: { dockerPath: updated.get('dockerPath') } },
        });
      }
    })
  );
}

export function deactivate(): void {
  client = null;
}
