import * as hone from '@honeide/api';

const blameDecorationType = hone.window.createTextEditorDecorationType({
  after: {
    color: 'rgba(153, 153, 153, 0.6)',
    margin: '0 0 0 3em',
    fontStyle: 'italic',
  },
});

let blameEnabled = false;

export function toggleBlame(context: hone.ExtensionContext): void {
  blameEnabled = !blameEnabled;

  if (blameEnabled) {
    updateBlameAnnotations(hone.window.activeTextEditor);
    context.subscriptions.push(
      hone.window.onDidChangeActiveTextEditor(updateBlameAnnotations),
      hone.window.onDidChangeTextEditorSelection(
        (e) => updateBlameForLine(e.textEditor, e.selections[0]?.active.line)
      )
    );
  } else {
    hone.window.activeTextEditor?.setDecorations(blameDecorationType, []);
  }
}

async function updateBlameAnnotations(editor: hone.TextEditor | undefined): Promise<void> {
  if (!editor || !blameEnabled) return;

  const blame = await hone.git.blame(editor.document.uri);
  if (!blame) return;

  const config = hone.workspace.getConfiguration('git.blame');
  const format = config.get<string>('format', '${author}, ${date} - ${message}');

  const decorations: hone.DecorationOptions[] = blame.lines.map((line, index) => ({
    range: new hone.Range(index, Number.MAX_SAFE_INTEGER, index, Number.MAX_SAFE_INTEGER),
    renderOptions: {
      after: {
        contentText: formatBlame(line, format),
      },
    },
  }));

  editor.setDecorations(blameDecorationType, decorations);
}

function formatBlame(
  line: { author: string; date: string; message: string; hash: string },
  format: string
): string {
  return format
    .replace('${author}', line.author)
    .replace('${date}', line.date)
    .replace('${message}', line.message.substring(0, 50))
    .replace('${hash}', line.hash.substring(0, 7));
}

async function updateBlameForLine(editor: hone.TextEditor, line: number | undefined): Promise<void> {
  // Show detailed blame for just the current line (lighter weight)
  if (!editor || line === undefined || !blameEnabled) return;
  // Implementation: query blame for single line, update decoration
}
