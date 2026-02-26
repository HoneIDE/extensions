import * as hone from '@honeide/api';

let previewPanel: hone.WebviewPanel | null = null;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;

export function activate(context: hone.ExtensionContext): void {
  const config = hone.workspace.getConfiguration('markdown');

  // Show Preview
  context.subscriptions.push(
    hone.commands.registerCommand('hone.markdown.showPreview', () => {
      openPreview(context, hone.ViewColumn.Active);
    })
  );

  // Show Preview to Side
  context.subscriptions.push(
    hone.commands.registerCommand('hone.markdown.showPreviewToSide', () => {
      openPreview(context, hone.ViewColumn.Beside);
    })
  );

  // Toggle Bold
  context.subscriptions.push(
    hone.commands.registerCommand('hone.markdown.toggleBold', async () => {
      await toggleInlineDecoration('**');
    })
  );

  // Toggle Italic
  context.subscriptions.push(
    hone.commands.registerCommand('hone.markdown.toggleItalic', async () => {
      await toggleInlineDecoration('*');
    })
  );

  // Toggle Code
  context.subscriptions.push(
    hone.commands.registerCommand('hone.markdown.toggleCode', async () => {
      await toggleInlineDecoration('`');
    })
  );

  // Toggle Code Block
  context.subscriptions.push(
    hone.commands.registerCommand('hone.markdown.toggleCodeBlock', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor) return;

      const selection = editor.selection;
      const selectedText = editor.document.getText(selection);

      await editor.edit((editBuilder) => {
        editBuilder.replace(selection, `\`\`\`\n${selectedText}\n\`\`\``);
      });
    })
  );

  // Toggle Strikethrough
  context.subscriptions.push(
    hone.commands.registerCommand('hone.markdown.toggleStrikethrough', async () => {
      await toggleInlineDecoration('~~');
    })
  );

  // Insert Link
  context.subscriptions.push(
    hone.commands.registerCommand('hone.markdown.insertLink', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor) return;

      const selectedText = editor.document.getText(editor.selection);
      const url = await hone.window.showInputBox({ prompt: 'Enter URL', placeHolder: 'https://example.com' });
      if (url === undefined) return;

      const linkText = selectedText || 'link text';
      await editor.edit((editBuilder) => {
        editBuilder.replace(editor.selection, `[${linkText}](${url})`);
      });
    })
  );

  // Insert Image
  context.subscriptions.push(
    hone.commands.registerCommand('hone.markdown.insertImage', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor) return;

      const url = await hone.window.showInputBox({ prompt: 'Enter image URL', placeHolder: 'https://example.com/image.png' });
      if (url === undefined) return;
      const alt = await hone.window.showInputBox({ prompt: 'Enter alt text', placeHolder: 'Image description' });
      if (alt === undefined) return;

      await editor.edit((editBuilder) => {
        editBuilder.replace(editor.selection, `![${alt}](${url})`);
      });
    })
  );

  // Insert Table
  context.subscriptions.push(
    hone.commands.registerCommand('hone.markdown.insertTable', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor) return;

      const table = [
        '| Header 1 | Header 2 | Header 3 |',
        '| --- | --- | --- |',
        '| Cell 1 | Cell 2 | Cell 3 |',
      ].join('\n');

      await editor.edit((editBuilder) => {
        editBuilder.replace(editor.selection, table);
      });
    })
  );

  // Generate TOC
  context.subscriptions.push(
    hone.commands.registerCommand('hone.markdown.generateToc', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor) return;

      const text = editor.document.getText();
      const toc = generateToc(text);

      await editor.edit((editBuilder) => {
        editBuilder.replace(editor.selection, toc);
      });
    })
  );

  // Update TOC
  context.subscriptions.push(
    hone.commands.registerCommand('hone.markdown.updateToc', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor) return;

      const text = editor.document.getText();
      const newToc = generateToc(text);

      // Find existing TOC markers and replace
      const tocStart = text.indexOf('<!-- toc -->');
      const tocEnd = text.indexOf('<!-- tocstop -->');

      if (tocStart === -1 || tocEnd === -1) {
        hone.window.showInformationMessage('No TOC markers found. Use <!-- toc --> and <!-- tocstop --> to mark the TOC location.');
        return;
      }

      const startPos = editor.document.positionAt(tocStart + '<!-- toc -->'.length);
      const endPos = editor.document.positionAt(tocEnd);

      await editor.edit((editBuilder) => {
        editBuilder.replace(new hone.Range(startPos, endPos), `\n${newToc}\n`);
      });
    })
  );

  // Listen to config changes for preview
  context.subscriptions.push(
    hone.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('markdown.preview') && previewPanel) {
        updatePreviewContent(hone.window.activeTextEditor);
      }
    })
  );

  void config;
}

function openPreview(context: hone.ExtensionContext, viewColumn: hone.ViewColumn): void {
  const editor = hone.window.activeTextEditor;
  if (!editor) return;

  if (previewPanel) {
    previewPanel.reveal(viewColumn);
  } else {
    previewPanel = hone.window.createWebviewPanel(
      'markdownPreview',
      'Markdown Preview',
      viewColumn,
      {
        enableScripts: true,
        localResourceRoots: [],
      }
    );

    previewPanel.onDidDispose(() => {
      previewPanel = null;
    });

    context.subscriptions.push(previewPanel);
  }

  updatePreviewContent(editor);

  // Update preview on document change (debounced at 300ms)
  context.subscriptions.push(
    hone.workspace.onDidChangeTextDocument((e) => {
      if (e.document === hone.window.activeTextEditor?.document) {
        if (debounceTimer) clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          updatePreviewContent(hone.window.activeTextEditor);
        }, 300);
      }
    })
  );
}

function updatePreviewContent(editor: hone.TextEditor | undefined): void {
  if (!previewPanel || !editor) return;

  const config = hone.workspace.getConfiguration('markdown');
  const fontSize = config.get<number>('preview.fontSize', 14);
  const lineHeight = config.get<number>('preview.lineHeight', 1.6);

  const markdownText = editor.document.getText();
  const htmlContent = renderMarkdown(markdownText);

  previewPanel.webview.html = getPreviewHtml(htmlContent, fontSize, lineHeight);
  previewPanel.title = `Preview: ${editor.document.uri.path.split('/').pop()}`;
}

function renderMarkdown(text: string): string {
  // Basic Markdown rendering - in production this would use a full GFM renderer
  return text
    // Headers
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    // Bold
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    // Italic
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    // Strikethrough
    .replace(/~~(.+?)~~/g, '<del>$1</del>')
    // Inline code
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    // Links
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
    // Images
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img alt="$1" src="$2" />')
    // Horizontal rule
    .replace(/^---$/gm, '<hr />')
    // Blockquotes
    .replace(/^> (.+)$/gm, '<blockquote>$1</blockquote>')
    // Unordered lists
    .replace(/^\* (.+)$/gm, '<li>$1</li>')
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    // Task lists
    .replace(/^- \[x\] (.+)$/gm, '<li><input type="checkbox" checked disabled /> $1</li>')
    .replace(/^- \[ \] (.+)$/gm, '<li><input type="checkbox" disabled /> $1</li>')
    // Paragraphs
    .replace(/\n\n/g, '</p><p>')
    .replace(/^(?!<[h1-6]|<hr|<ul|<ol|<li|<block)(.+)$/gm, '$1');
}

function getPreviewHtml(content: string, fontSize: number, lineHeight: number): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src https: data:;" />
  <title>Markdown Preview</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif;
      font-size: ${fontSize}px;
      line-height: ${lineHeight};
      max-width: 800px;
      margin: 0 auto;
      padding: 2rem;
      color: var(--vscode-foreground, #333);
      background: var(--vscode-editor-background, #fff);
    }
    h1, h2, h3, h4, h5, h6 { margin-top: 1.5em; margin-bottom: 0.5em; }
    h1 { font-size: 2em; border-bottom: 1px solid #eee; padding-bottom: 0.3em; }
    h2 { font-size: 1.5em; border-bottom: 1px solid #eee; padding-bottom: 0.3em; }
    code { background: rgba(0,0,0,0.05); padding: 0.2em 0.4em; border-radius: 3px; font-size: 0.9em; }
    pre { background: rgba(0,0,0,0.05); padding: 1em; border-radius: 6px; overflow: auto; }
    blockquote { border-left: 4px solid #ddd; margin: 0; padding-left: 1em; color: #666; }
    table { border-collapse: collapse; width: 100%; }
    th, td { border: 1px solid #ddd; padding: 0.5em 1em; }
    th { background: rgba(0,0,0,0.05); }
    img { max-width: 100%; }
    a { color: #0078d4; }
    hr { border: none; border-top: 1px solid #eee; }
    li { margin: 0.25em 0; }
  </style>
</head>
<body>
  <article>${content}</article>
</body>
</html>`;
}

async function toggleInlineDecoration(marker: string): Promise<void> {
  const editor = hone.window.activeTextEditor;
  if (!editor) return;

  const selection = editor.selection;
  const selectedText = editor.document.getText(selection);

  await editor.edit((editBuilder) => {
    if (selectedText.startsWith(marker) && selectedText.endsWith(marker)) {
      // Remove decoration
      editBuilder.replace(selection, selectedText.slice(marker.length, -marker.length));
    } else {
      // Add decoration
      editBuilder.replace(selection, `${marker}${selectedText}${marker}`);
    }
  });
}

function generateToc(text: string): string {
  const headingRegex = /^(#{1,6})\s+(.+)$/gm;
  const lines: string[] = [];
  let match: RegExpExecArray | null;

  while ((match = headingRegex.exec(text)) !== null) {
    const level = match[1].length;
    const title = match[2].trim();
    const anchor = title.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-');
    const indent = '  '.repeat(level - 1);
    lines.push(`${indent}- [${title}](#${anchor})`);
  }

  return lines.join('\n');
}

export function deactivate(): void {
  if (debounceTimer) clearTimeout(debounceTimer);
  previewPanel = null;
}
