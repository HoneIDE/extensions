import * as hone from '@honeide/api';
import { toggleBlame } from './blame';
import { createGitStatusBar } from './statusbar';
import { openGitGraph } from './graph';

export function activate(context: hone.ExtensionContext): void {
  const config = hone.workspace.getConfiguration('git');

  if (!config.get<boolean>('enabled', true)) {
    return;
  }

  // Status bar integration
  createGitStatusBar(context);

  // Stage file
  context.subscriptions.push(
    hone.commands.registerCommand('hone.git.stageFile', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor) return;
      const repo = hone.git.getRepository(editor.document.uri);
      if (!repo) return;
      await repo.add([editor.document.uri]);
    })
  );

  // Unstage file
  context.subscriptions.push(
    hone.commands.registerCommand('hone.git.unstageFile', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor) return;
      const repo = hone.git.getRepository(editor.document.uri);
      if (!repo) return;
      await repo.revert([editor.document.uri]);
    })
  );

  // Stage all
  context.subscriptions.push(
    hone.commands.registerCommand('hone.git.stageAll', async () => {
      const repo = hone.git.getRepository(hone.workspace.workspaceFolders?.[0]?.uri);
      if (!repo) return;
      const status = await repo.getStatus();
      const allFiles = [
        ...status.modified,
        ...status.added,
        ...status.deleted,
        ...status.untracked,
      ].map((f) => hone.Uri.file(f.path));
      await repo.add(allFiles);
    })
  );

  // Commit staged
  context.subscriptions.push(
    hone.commands.registerCommand('hone.git.commit', async () => {
      const repo = hone.git.getRepository(hone.workspace.workspaceFolders?.[0]?.uri);
      if (!repo) return;
      const message = await hone.window.showInputBox({ prompt: 'Commit message', placeHolder: 'Enter commit message...' });
      if (!message) return;
      await repo.commit(message);
      hone.window.showInformationMessage(`Committed: ${message}`);
    })
  );

  // Commit all
  context.subscriptions.push(
    hone.commands.registerCommand('hone.git.commitAll', async () => {
      const repo = hone.git.getRepository(hone.workspace.workspaceFolders?.[0]?.uri);
      if (!repo) return;
      const status = await repo.getStatus();
      const allFiles = [
        ...status.modified,
        ...status.added,
        ...status.deleted,
      ].map((f) => hone.Uri.file(f.path));
      await repo.add(allFiles);
      const message = await hone.window.showInputBox({ prompt: 'Commit message', placeHolder: 'Enter commit message...' });
      if (!message) return;
      await repo.commit(message);
      hone.window.showInformationMessage(`Committed all: ${message}`);
    })
  );

  // Push
  context.subscriptions.push(
    hone.commands.registerCommand('hone.git.push', async () => {
      const repo = hone.git.getRepository(hone.workspace.workspaceFolders?.[0]?.uri);
      if (!repo) return;
      if (config.get<boolean>('confirmSync', true)) {
        const confirmed = await hone.window.showQuickPick(['Push', 'Cancel'], { placeHolder: 'Push to remote?' });
        if (confirmed !== 'Push') return;
      }
      await repo.push();
      hone.window.showInformationMessage('Pushed successfully.');
    })
  );

  // Pull
  context.subscriptions.push(
    hone.commands.registerCommand('hone.git.pull', async () => {
      const repo = hone.git.getRepository(hone.workspace.workspaceFolders?.[0]?.uri);
      if (!repo) return;
      await repo.pull();
      hone.window.showInformationMessage('Pulled successfully.');
    })
  );

  // Fetch
  context.subscriptions.push(
    hone.commands.registerCommand('hone.git.fetch', async () => {
      const repo = hone.git.getRepository(hone.workspace.workspaceFolders?.[0]?.uri);
      if (!repo) return;
      await repo.fetch();
      hone.window.showInformationMessage('Fetched successfully.');
    })
  );

  // Create branch
  context.subscriptions.push(
    hone.commands.registerCommand('hone.git.createBranch', async () => {
      const repo = hone.git.getRepository(hone.workspace.workspaceFolders?.[0]?.uri);
      if (!repo) return;
      const name = await hone.window.showInputBox({ prompt: 'New branch name', placeHolder: 'feature/my-branch' });
      if (!name) return;
      await repo.createBranch(name, true);
      hone.window.showInformationMessage(`Created and switched to branch: ${name}`);
    })
  );

  // Switch branch
  context.subscriptions.push(
    hone.commands.registerCommand('hone.git.switchBranch', async () => {
      const repo = hone.git.getRepository(hone.workspace.workspaceFolders?.[0]?.uri);
      if (!repo) return;
      const branches = await repo.getBranches();
      const selected = await hone.window.showQuickPick(
        branches.map((b) => ({ label: b.name, description: b.commit })),
        { placeHolder: 'Select branch to switch to' }
      );
      if (!selected) return;
      await repo.checkout(selected.label);
    })
  );

  // Delete branch
  context.subscriptions.push(
    hone.commands.registerCommand('hone.git.deleteBranch', async () => {
      const repo = hone.git.getRepository(hone.workspace.workspaceFolders?.[0]?.uri);
      if (!repo) return;
      const branches = await repo.getBranches({ remote: false });
      const selected = await hone.window.showQuickPick(
        branches.map((b) => b.name),
        { placeHolder: 'Select branch to delete' }
      );
      if (!selected) return;
      const confirmed = await hone.window.showQuickPick(['Delete', 'Cancel'], { placeHolder: `Delete branch '${selected}'?` });
      if (confirmed !== 'Delete') return;
      await repo.deleteBranch(selected);
      hone.window.showInformationMessage(`Deleted branch: ${selected}`);
    })
  );

  // View log
  context.subscriptions.push(
    hone.commands.registerCommand('hone.git.viewLog', async () => {
      const repo = hone.git.getRepository(hone.workspace.workspaceFolders?.[0]?.uri);
      if (!repo) return;
      const commits = await repo.log({ maxEntries: 50 });
      const items = commits.map((c) => ({
        label: c.message,
        description: `${c.hash.substring(0, 7)} by ${c.authorName}`,
        detail: c.authorDate,
      }));
      await hone.window.showQuickPick(items, { placeHolder: 'Git Log' });
    })
  );

  // View graph
  context.subscriptions.push(
    hone.commands.registerCommand('hone.git.viewGraph', async () => {
      const repo = hone.git.getRepository(hone.workspace.workspaceFolders?.[0]?.uri);
      if (!repo) return;
      openGitGraph(context, repo);
    })
  );

  // Toggle blame
  context.subscriptions.push(
    hone.commands.registerCommand('hone.git.toggleBlame', () => {
      if (config.get<boolean>('blame.enabled', true)) {
        toggleBlame(context);
      }
    })
  );

  // View file history
  context.subscriptions.push(
    hone.commands.registerCommand('hone.git.viewFileHistory', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor) return;
      const repo = hone.git.getRepository(editor.document.uri);
      if (!repo) return;
      const commits = await repo.log({ path: editor.document.uri.fsPath, maxEntries: 30 });
      const items = commits.map((c) => ({
        label: c.message,
        description: `${c.hash.substring(0, 7)} by ${c.authorName}`,
        detail: c.authorDate,
      }));
      await hone.window.showQuickPick(items, { placeHolder: `File history: ${editor.document.uri.path.split('/').pop()}` });
    })
  );

  // Diff with previous
  context.subscriptions.push(
    hone.commands.registerCommand('hone.git.diffWithPrevious', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor) return;
      const repo = hone.git.getRepository(editor.document.uri);
      if (!repo) return;
      const commits = await repo.log({ path: editor.document.uri.fsPath, maxEntries: 2 });
      if (commits.length < 2) {
        hone.window.showInformationMessage('No previous revision found.');
        return;
      }
      const previousUri = await repo.show(commits[1].hash, editor.document.uri.fsPath);
      await hone.commands.executeCommand('hone.diff', previousUri, editor.document.uri, `${editor.document.uri.path} (previous)`);
    })
  );

  // Stash
  context.subscriptions.push(
    hone.commands.registerCommand('hone.git.stash', async () => {
      const repo = hone.git.getRepository(hone.workspace.workspaceFolders?.[0]?.uri);
      if (!repo) return;
      const message = await hone.window.showInputBox({ prompt: 'Stash message (optional)', placeHolder: 'WIP' });
      await repo.createStash(message);
      hone.window.showInformationMessage('Changes stashed.');
    })
  );

  // Stash pop
  context.subscriptions.push(
    hone.commands.registerCommand('hone.git.stashPop', async () => {
      const repo = hone.git.getRepository(hone.workspace.workspaceFolders?.[0]?.uri);
      if (!repo) return;
      await repo.popStash();
      hone.window.showInformationMessage('Stash applied.');
    })
  );

  // Auto-fetch setup
  if (config.get<boolean>('autofetch', false)) {
    const period = config.get<number>('autofetchPeriod', 180) * 1000;
    const interval = setInterval(async () => {
      const repo = hone.git.getRepository(hone.workspace.workspaceFolders?.[0]?.uri);
      if (repo) await repo.fetch();
    }, period);
    context.subscriptions.push({ dispose: () => clearInterval(interval) });
  }
}

export function deactivate(): void {
  // All cleanup is handled by context.subscriptions
}
