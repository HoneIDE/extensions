import * as hone from '@honeide/api';

export function createGitStatusBar(context: hone.ExtensionContext): void {
  const branchItem = hone.window.createStatusBarItem(hone.StatusBarAlignment.Left, 1000);
  branchItem.command = 'hone.git.switchBranch';
  context.subscriptions.push(branchItem);

  const syncItem = hone.window.createStatusBarItem(hone.StatusBarAlignment.Left, 999);
  syncItem.command = 'hone.git.push';
  context.subscriptions.push(syncItem);

  async function update(): Promise<void> {
    const repo = hone.git.getRepository(hone.workspace.workspaceFolders?.[0]?.uri);
    if (!repo) {
      branchItem.hide();
      syncItem.hide();
      return;
    }

    const head = await repo.getHEAD();
    const status = await repo.getStatus();

    // Branch name
    branchItem.text = `$(git-branch) ${head.name ?? head.commit?.substring(0, 7) ?? 'unknown'}`;
    branchItem.tooltip = `Branch: ${head.name}`;

    // Dirty state indicator
    const dirty = status.modified.length + status.added.length + status.deleted.length;
    if (dirty > 0) {
      branchItem.text += ` $(circle-filled)`;
      branchItem.tooltip += ` (${dirty} change${dirty !== 1 ? 's' : ''})`;
    }

    branchItem.show();

    // Sync state (ahead/behind)
    const tracking = await repo.getTrackingBranch();
    if (tracking) {
      const { ahead, behind } = tracking;
      if (ahead > 0 || behind > 0) {
        const parts: string[] = [];
        if (behind > 0) parts.push(`$(arrow-down) ${behind}`);
        if (ahead > 0) parts.push(`$(arrow-up) ${ahead}`);
        syncItem.text = parts.join(' ');
        syncItem.tooltip = `${behind} behind, ${ahead} ahead of ${tracking.name}`;
        syncItem.show();
      } else {
        syncItem.hide();
      }
    } else {
      syncItem.hide();
    }
  }

  // Update on various events
  update();
  context.subscriptions.push(
    hone.workspace.onDidSaveTextDocument(() => update()),
    hone.git.onDidChangeRepository(() => update()),
    hone.window.onDidChangeActiveTextEditor(() => update())
  );

  // Periodic update for fetch/push changes from remote
  const interval = setInterval(update, 30_000);
  context.subscriptions.push({ dispose: () => clearInterval(interval) });
}
