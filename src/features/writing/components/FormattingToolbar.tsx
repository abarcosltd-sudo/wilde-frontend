import React, { useEffect, useState } from 'react';
import { IonIcon } from '@ionic/react';
import { arrowRedoOutline, arrowUndoOutline, listOutline } from 'ionicons/icons';
import Tooltip from '@/components/ui/Tooltip';
import { RichTextEditorHandle } from '@/components/ui/RichTextEditor';

interface Format {
  label: string;
  command: string;
  /** For `formatBlock`: the tag this button turns the current line into. */
  block?: 'h3' | 'blockquote';
  face: React.ReactNode;
  /** Undo and redo are actions, not styles, so they never show as switched on. */
  isAction?: boolean;
}

const alignIcon = (lines: [number, number][]) => (
  <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    {lines.map(([from, to], i) => <line key={i} x1={from} x2={to} y1={4 + i * 5} y2={4 + i * 5} />)}
  </svg>
);

const icon = (name: string) => <IonIcon icon={name} aria-hidden="true" className="text-lg" />;

const GROUPS: Format[][] = [
  [
    { label: 'Bold', command: 'bold', face: <span className="font-bold">B</span> },
    { label: 'Italic', command: 'italic', face: <span className="italic font-serif">I</span> },
    { label: 'Underline', command: 'underline', face: <span className="underline">U</span> },
    { label: 'Strikethrough', command: 'strikeThrough', face: <span className="line-through">S</span> },
  ],
  [
    { label: 'Heading', command: 'formatBlock', block: 'h3', face: <span className="font-bold">H</span> },
    { label: 'Bulleted list', command: 'insertUnorderedList', face: icon(listOutline) },
    { label: 'Numbered list', command: 'insertOrderedList', face: <span className="font-semibold">1.</span> },
    { label: 'Quote', command: 'formatBlock', block: 'blockquote', face: <span className="text-xl leading-none">“”</span> },
  ],
  [
    { label: 'Align left', command: 'justifyLeft', face: alignIcon([[2, 16], [2, 11], [2, 14]]) },
    { label: 'Align centre', command: 'justifyCenter', face: alignIcon([[2, 16], [5, 13], [3, 15]]) },
    { label: 'Align right', command: 'justifyRight', face: alignIcon([[2, 16], [7, 16], [4, 16]]) },
  ],
  [
    { label: 'Undo', command: 'undo', face: icon(arrowUndoOutline), isAction: true },
    { label: 'Redo', command: 'redo', face: icon(arrowRedoOutline), isAction: true },
  ],
];

/** Which styles apply where the cursor is. Empty when it is not in the editor. */
const activeFormats = (): Set<string> => {
  const node = window.getSelection()?.focusNode;
  const element = node instanceof Element ? node : node?.parentElement;
  const active = new Set<string>();
  if (!element?.closest('.rich-text-editor')) return active;

  const block = String(document.queryCommandValue('formatBlock')).toLowerCase();
  for (const format of GROUPS.flat()) {
    if (format.isAction) continue;
    const isOn = format.block ? block === format.block : document.queryCommandState(format.command);
    if (isOn) active.add(format.label);
  }
  return active;
};

const FormattingToolbar: React.FC<{ editor: React.RefObject<RichTextEditorHandle> }> = ({ editor }) => {
  const [active, setActive] = useState<Set<string>>(new Set());

  useEffect(() => {
    const update = () => setActive(activeFormats());
    document.addEventListener('selectionchange', update);
    return () => document.removeEventListener('selectionchange', update);
  }, []);

  const apply = (format: Format) => {
    // Pressing a block style that is already on turns the line back into plain text.
    const arg = format.block ? (active.has(format.label) ? 'div' : format.block) : undefined;
    editor.current?.exec(format.command, arg);
    setActive(activeFormats());
  };

  return (
    <div role="toolbar" aria-label="Text formatting"
      className="flex items-center gap-1 overflow-x-auto no-scrollbar px-3 py-1.5 border-t border-wilde-border">
      {GROUPS.map((group, i) => (
        <React.Fragment key={i}>
          {i > 0 && <span aria-hidden="true" className="h-5 w-px shrink-0 bg-wilde-border" />}
          {group.map(format => (
            <span key={format.label} className="flex shrink-0">
              <Tooltip label={format.label} side="top">
                <button type="button"
                  // Keeps the selected text selected (and the phone keyboard up).
                  onMouseDown={e => e.preventDefault()}
                  onClick={() => apply(format)}
                  aria-label={format.label}
                  aria-pressed={format.isAction ? undefined : active.has(format.label)}
                  className={'min-w-10 h-10 flex items-center justify-center rounded-lg text-[15px] ' +
                    'transition-colors focus-visible:outline-none focus-visible:ring-2 ' +
                    'focus-visible:ring-brand-strong ' +
                    (active.has(format.label)
                      ? 'bg-wilde-black text-wilde-on-ink'
                      : 'active:bg-wilde-subtle')}>
                  {format.face}
                </button>
              </Tooltip>
            </span>
          ))}
        </React.Fragment>
      ))}
    </div>
  );
};

export default FormattingToolbar;
