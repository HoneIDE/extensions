import * as hone from '@honeide/api';

let graphPanel: hone.WebviewPanel | null = null;

export function openGitGraph(
  context: hone.ExtensionContext,
  repo: hone.GitRepository
): void {
  if (graphPanel) {
    graphPanel.reveal(hone.ViewColumn.One);
    return;
  }

  graphPanel = hone.window.createWebviewPanel(
    'gitGraph',
    'Git Graph',
    hone.ViewColumn.One,
    {
      enableScripts: true,
      retainContextWhenHidden: true,
    }
  );

  graphPanel.onDidDispose(() => {
    graphPanel = null;
  });

  context.subscriptions.push(graphPanel);

  void loadGraphContent(graphPanel, repo);

  // Handle messages from webview
  graphPanel.webview.onDidReceiveMessage(async (message: { type: string; hash?: string }) => {
    if (message.type === 'refresh') {
      await loadGraphContent(graphPanel!, repo);
    }
    if (message.type === 'checkout' && message.hash) {
      await repo.checkout(message.hash);
      hone.window.showInformationMessage(`Checked out ${message.hash.substring(0, 7)}`);
      await loadGraphContent(graphPanel!, repo);
    }
  });
}

async function loadGraphContent(
  panel: hone.WebviewPanel,
  repo: hone.GitRepository
): Promise<void> {
  const commits = await repo.log({ maxEntries: 100 });
  const branches = await repo.getBranches();
  const head = await repo.getHEAD();

  panel.webview.html = getGraphHtml(commits, branches, head);
}

function getGraphHtml(
  commits: hone.GitCommit[],
  branches: hone.GitBranch[],
  head: hone.GitHead
): string {
  const branchMap = new Map<string, string[]>();
  for (const branch of branches) {
    if (branch.commit) {
      const existing = branchMap.get(branch.commit) ?? [];
      existing.push(branch.name);
      branchMap.set(branch.commit, existing);
    }
  }

  const rows = commits.map((commit, index) => {
    const isHead = commit.hash === head.commit;
    const commitBranches = branchMap.get(commit.hash) ?? [];
    const branchLabels = commitBranches
      .map((b) => `<span class="branch-label${isHead && b === head.name ? ' head' : ''}">${escapeHtml(b)}</span>`)
      .join(' ');

    return `
      <tr class="commit-row${isHead ? ' is-head' : ''}" data-hash="${commit.hash}" onclick="selectCommit('${commit.hash}')">
        <td class="graph-col">
          <svg width="20" height="24" viewBox="0 0 20 24">
            ${index < commits.length - 1 ? '<line x1="10" y1="12" x2="10" y2="24" stroke="#666" stroke-width="2"/>' : ''}
            ${index > 0 ? '<line x1="10" y1="0" x2="10" y2="12" stroke="#666" stroke-width="2"/>' : ''}
            <circle cx="10" cy="12" r="4" fill="${isHead ? '#0078d4' : '#666'}"/>
          </svg>
        </td>
        <td class="hash-col">${commit.hash.substring(0, 7)}</td>
        <td class="message-col">${branchLabels} ${escapeHtml(commit.message)}</td>
        <td class="author-col">${escapeHtml(commit.authorName ?? '')}</td>
        <td class="date-col">${commit.authorDate ?? ''}</td>
      </tr>
    `;
  }).join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline';" />
  <title>Git Graph</title>
  <style>
    body { font-family: var(--vscode-font-family, monospace); font-size: 13px; background: var(--vscode-editor-background, #1e1e1e); color: var(--vscode-foreground, #d4d4d4); margin: 0; padding: 0; }
    table { width: 100%; border-collapse: collapse; }
    th { padding: 6px 8px; text-align: left; border-bottom: 1px solid #333; position: sticky; top: 0; background: var(--vscode-editor-background, #1e1e1e); font-weight: 600; }
    td { padding: 4px 8px; border-bottom: 1px solid rgba(255,255,255,0.05); }
    .commit-row:hover { background: rgba(255,255,255,0.05); cursor: pointer; }
    .commit-row.is-head { background: rgba(0,120,212,0.1); }
    .hash-col { font-family: monospace; color: #888; width: 70px; }
    .graph-col { width: 30px; padding: 0; }
    .message-col { max-width: 400px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .author-col { color: #aaa; width: 130px; }
    .date-col { color: #888; width: 160px; white-space: nowrap; }
    .branch-label { background: #333; border: 1px solid #555; padding: 1px 6px; border-radius: 3px; font-size: 11px; margin-right: 4px; }
    .branch-label.head { background: #0078d4; border-color: #0078d4; color: #fff; }
    .toolbar { padding: 8px; border-bottom: 1px solid #333; display: flex; gap: 8px; }
    button { background: #333; color: #d4d4d4; border: 1px solid #555; padding: 4px 12px; border-radius: 3px; cursor: pointer; }
    button:hover { background: #444; }
  </style>
</head>
<body>
  <div class="toolbar">
    <button onclick="refresh()">Refresh</button>
  </div>
  <table>
    <thead>
      <tr>
        <th></th>
        <th>Hash</th>
        <th>Message</th>
        <th>Author</th>
        <th>Date</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
  <script>
    const vscode = acquireVsCodeApi();
    function refresh() { vscode.postMessage({ type: 'refresh' }); }
    function selectCommit(hash) {
      document.querySelectorAll('.commit-row').forEach(r => r.classList.remove('selected'));
      document.querySelector('[data-hash="' + hash + '"]')?.classList.add('selected');
    }
  </script>
</body>
</html>`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
