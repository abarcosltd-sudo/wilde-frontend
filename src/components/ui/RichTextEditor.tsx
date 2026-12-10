import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { sanitizeHtml } from '@/utils';

export interface RichTextEditorHandle {
  exec: (command: string, arg?: string) => void;
}

interface RichTextEditorProps {
  value: string;
  /** Return false to refuse the edit; the editor then puts the text back. */
  onChange: (html: string) => boolean | void;
  placeholder?: string;
  className?: string;
}

const caretOffset = (root: HTMLElement) => {
  const selection = window.getSelection();
  if (!selection?.rangeCount) return 0;
  const range = selection.getRangeAt(0).cloneRange();
  range.selectNodeContents(root);
  range.setEnd(selection.focusNode!, selection.focusOffset);
  return range.toString().length;
};

const placeCaret = (root: HTMLElement, offset: number) => {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let remaining = offset;
  let node = walker.nextNode();
  while (node && remaining > (node.textContent?.length ?? 0)) {
    remaining -= node.textContent?.length ?? 0;
    node = walker.nextNode();
  }
  const range = document.createRange();
  if (node) range.setStart(node, remaining);
  else { range.selectNodeContents(root); range.collapse(false); }
  range.collapse(true);
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
};

const RichTextEditor = forwardRef<RichTextEditorHandle, RichTextEditorProps>(
  ({ value, onChange, placeholder, className }, ref) => {
    const divRef = useRef<HTMLDivElement>(null);
    const lastValue = useRef(value);
    const lastRange = useRef<Range | null>(null);

    // The div renders empty, so text that is already there at mount has to be
    // written in; the effect below only reacts to later changes.
    useEffect(() => {
      if (divRef.current) divRef.current.innerHTML = sanitizeHtml(lastValue.current);
    }, []);

    useEffect(() => {
      const el = divRef.current;
      if (!el || value === lastValue.current || document.activeElement === el) return;
      el.innerHTML = sanitizeHtml(value);
      lastValue.current = value;
    }, [value]);

    // Remembers where the cursor was, so a toolbar button reached with the
    // keyboard still formats that spot and not the start of the text.
    useEffect(() => {
      const remember = () => {
        const selection = window.getSelection();
        if (!selection?.rangeCount) return;
        const range = selection.getRangeAt(0);
        if (divRef.current?.contains(range.commonAncestorContainer)) lastRange.current = range.cloneRange();
      };
      document.addEventListener('selectionchange', remember);
      return () => document.removeEventListener('selectionchange', remember);
    }, []);

    const handleInput = () => {
      const el = divRef.current;
      if (!el) return;
      const html = el.innerHTML;
      const caret = caretOffset(el);
      const lengthWas = (el.textContent ?? '').length;
      if (onChange(html) === false) {
        el.innerHTML = sanitizeHtml(lastValue.current);
        // Back to where the refused text went in, not to the start.
        placeCaret(el, Math.max(0, caret - (lengthWas - (el.textContent ?? '').length)));
        return;
      }
      lastValue.current = html;
    };

    useImperativeHandle(ref, () => ({
      exec: (command, arg) => {
        const el = divRef.current;
        if (!el) return;
        const selection = window.getSelection();
        const isInside = !!selection?.anchorNode && el.contains(selection.anchorNode);
        el.focus();
        if (!isInside && lastRange.current) {
          selection?.removeAllRanges();
          selection?.addRange(lastRange.current);
        }
        document.execCommand(command, false, arg);
        handleInput();
      },
    }));

    return (
      <div
        ref={divRef}
        contentEditable
        suppressContentEditableWarning
        onInput={handleInput}
        data-placeholder={placeholder}
        className={`rich-text-editor rich-text-content ${className ?? ''}`} />
    );
  }
);

RichTextEditor.displayName = 'RichTextEditor';

export default RichTextEditor;
