import * as hone from '@honeide/api';
import { registerLspServer } from '../../shared/lsp-helpers';

let htmlClient: hone.LanguageServerClient | null = null;
let cssClient: hone.LanguageServerClient | null = null;

export function activate(context: hone.ExtensionContext): void {
  const config = hone.workspace.getConfiguration();

  // Register HTML language server
  htmlClient = registerLspServer(context, {
    id: 'vscode-html-language-server',
    name: 'HTML Language Server',
    languageIds: ['html'],
    command: 'vscode-html-language-server',
    args: ['--stdio'],
    initializationOptions: {
      embeddedLanguages: { css: true, javascript: true },
      provideFormatter: true,
    },
  });

  // Register CSS language server
  cssClient = registerLspServer(context, {
    id: 'vscode-css-language-server',
    name: 'CSS Language Server',
    languageIds: ['css', 'scss', 'less'],
    command: 'vscode-css-language-server',
    args: ['--stdio'],
    initializationOptions: { provideFormatter: true },
  });

  // Emmet: Expand Abbreviation
  context.subscriptions.push(
    hone.commands.registerCommand('hone.html.expandAbbreviation', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor) return;

      const position = editor.selection.active;
      const line = editor.document.lineAt(position.line).text;
      const abbreviation = line.substring(0, position.character).trimStart();

      if (!abbreviation) return;

      const expanded = expandEmmet(abbreviation, editor.document.languageId);
      if (!expanded) {
        hone.window.showWarningMessage(`Could not expand Emmet abbreviation: ${abbreviation}`);
        return;
      }

      await editor.edit((editBuilder) => {
        const lineStart = new hone.Position(position.line, line.length - abbreviation.length);
        editBuilder.replace(new hone.Range(lineStart, position), expanded);
      });
    })
  );

  // Emmet: Wrap with Abbreviation
  context.subscriptions.push(
    hone.commands.registerCommand('hone.html.wrapWithAbbreviation', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor) return;

      const abbreviation = await hone.window.showInputBox({
        prompt: 'Enter Emmet abbreviation to wrap selection with',
        placeHolder: 'div.container',
      });

      if (!abbreviation) return;

      const selectedText = editor.document.getText(editor.selection);
      const wrapped = wrapWithEmmet(abbreviation, selectedText);

      await editor.edit((editBuilder) => {
        editBuilder.replace(editor.selection, wrapped);
      });
    })
  );

  // Remove surrounding tag
  context.subscriptions.push(
    hone.commands.registerCommand('hone.html.removeTag', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor) return;

      const position = editor.selection.active;
      const document = editor.document;
      const text = document.getText();
      const offset = document.offsetAt(position);

      const result = findSurroundingTag(text, offset);
      if (!result) {
        hone.window.showWarningMessage('No surrounding tag found.');
        return;
      }

      await editor.edit((editBuilder) => {
        // Remove closing tag first (higher offset), then opening tag
        editBuilder.delete(result.closingRange);
        editBuilder.delete(result.openingRange);
      });
    })
  );

  // Update (rename) tag
  context.subscriptions.push(
    hone.commands.registerCommand('hone.html.updateTag', async () => {
      const editor = hone.window.activeTextEditor;
      if (!editor) return;

      const newTag = await hone.window.showInputBox({
        prompt: 'Enter new tag name',
        placeHolder: 'div',
      });

      if (!newTag) return;

      hone.window.showInformationMessage(`Tag rename to '${newTag}' would be applied here.`);
    })
  );

  // Color picker placeholder
  context.subscriptions.push(
    hone.commands.registerCommand('hone.css.colorPicker', () => {
      hone.window.showInformationMessage('Color picker is provided by the CSS language server inline.');
    })
  );

  context.subscriptions.push(
    hone.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('html') && htmlClient) {
        const updated = hone.workspace.getConfiguration('html');
        htmlClient.sendNotification('workspace/didChangeConfiguration', {
          settings: {
            html: {
              format: { wrapLineLength: updated.get('format.wrapLineLength') },
              autoClosingTags: updated.get('autoClosingTags'),
            },
          },
        });
      }
      if (e.affectsConfiguration('css') && cssClient) {
        const updated = hone.workspace.getConfiguration('css');
        cssClient.sendNotification('workspace/didChangeConfiguration', {
          settings: {
            css: { validate: updated.get('validate') },
          },
        });
      }
    })
  );

  void config;
}

/**
 * Minimal Emmet expansion covering the most common abbreviations.
 * Supports: tag, tag.class, tag#id, tag.class#id, tag>child, tag*n, tag+sibling
 */
function expandEmmet(abbreviation: string, languageId: string): string | null {
  // Very basic Emmet engine - expand common patterns
  try {
    return expandNode(abbreviation, languageId === 'html');
  } catch {
    return null;
  }
}

function expandNode(abbr: string, isHtml: boolean): string {
  // Handle sibling: tag+tag
  if (abbr.includes('+')) {
    return abbr.split('+').map((part) => expandNode(part.trim(), isHtml)).join('\n');
  }

  // Handle child: tag>child
  if (abbr.includes('>')) {
    const [parent, ...children] = abbr.split('>');
    const childContent = expandNode(children.join('>'), isHtml);
    return buildTag(parent.trim(), `\n\t${childContent}\n`, isHtml);
  }

  // Handle multiplication: tag*n
  const multMatch = abbr.match(/^(.+)\*(\d+)$/);
  if (multMatch) {
    const count = parseInt(multMatch[2], 10);
    const base = multMatch[1];
    return Array.from({ length: count }, (_, i) =>
      buildTag(base, `$${i + 1}`, isHtml)
    ).join('\n');
  }

  return buildTag(abbr, '$0', isHtml);
}

function buildTag(abbr: string, content: string, isHtml: boolean): string {
  let tag = abbr;
  let classes = '';
  let id = '';

  const idMatch = tag.match(/#([^.#]+)/);
  if (idMatch) {
    id = idMatch[1];
    tag = tag.replace(/#[^.#]+/, '');
  }

  const classMatches = [...tag.matchAll(/\.([^.#]+)/g)];
  if (classMatches.length > 0) {
    classes = classMatches.map((m) => m[1]).join(' ');
    tag = tag.replace(/\.[^.#]+/g, '');
  }

  if (!tag || tag === '') tag = 'div';

  const attrs: string[] = [];
  if (id) attrs.push(`id="${id}"`);
  if (classes) attrs.push(`class="${classes}"`);

  const attrStr = attrs.length > 0 ? ' ' + attrs.join(' ') : '';

  const voidTags = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
    'link', 'meta', 'param', 'source', 'track', 'wbr']);

  if (isHtml && voidTags.has(tag)) {
    return `<${tag}${attrStr} />`;
  }

  return `<${tag}${attrStr}>${content}</${tag}>`;
}

function wrapWithEmmet(abbreviation: string, content: string): string {
  return buildTag(abbreviation, content, true);
}

function findSurroundingTag(
  text: string,
  offset: number
): { openingRange: hone.Range; closingRange: hone.Range } | null {
  // Simplified: just report that no tag was found if we can't parse
  void text;
  void offset;
  return null;
}

export function deactivate(): void {
  htmlClient = null;
  cssClient = null;
}
