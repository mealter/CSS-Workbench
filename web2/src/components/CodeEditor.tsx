import { basicSetup } from 'codemirror';
import { css } from '@codemirror/lang-css';
import { html } from '@codemirror/lang-html';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { EditorState } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { tags as t } from '@lezer/highlight';
import { useEffect, useRef } from 'react';

// Colours come from the active editor scheme's CSS variables, so switching schemes never rebuilds the editor.
const highlight = HighlightStyle.define([
  { tag: [t.keyword, t.modifier, t.operatorKeyword], color: 'var(--ed-keyword)' },
  { tag: [t.propertyName, t.attributeName], color: 'var(--ed-property)' },
  { tag: [t.string, t.special(t.string)], color: 'var(--ed-string)' },
  { tag: [t.number, t.unit, t.color, t.atom, t.bool], color: 'var(--ed-number)' },
  { tag: [t.comment, t.lineComment, t.blockComment], color: 'var(--ed-comment)', fontStyle: 'italic' },
  { tag: [t.tagName, t.className, t.labelName], color: 'var(--ed-tag)' },
  { tag: [t.attributeValue, t.variableName, t.constant(t.name)], color: 'var(--ed-attr)' },
  { tag: [t.punctuation, t.bracket, t.separator, t.angleBracket], color: 'var(--ed-punct)' },
]);

export interface EditorApi { setValue: (v: string) => void }

export function CodeEditor({ value, lang, onChange, onCursor, onRun, readOnly = false, apiRef, label }: {
  value: string; lang: 'css' | 'html'; onChange?: (v: string) => void; onCursor?: (line: number, col: number) => void; onRun?: () => void; readOnly?: boolean; apiRef?: React.MutableRefObject<EditorApi | null>; label: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const cb = useRef({ onChange, onCursor, onRun });
  cb.current = { onChange, onCursor, onRun };
  useEffect(() => {
    const view = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: value,
        extensions: [
          basicSetup, lang === 'css' ? css() : html(), syntaxHighlighting(highlight), EditorView.lineWrapping,
          EditorState.readOnly.of(readOnly), EditorView.editable.of(!readOnly),
          EditorView.contentAttributes.of({ 'aria-label': label }),
          keymap.of([{ key: 'Mod-Enter', run: () => { cb.current.onRun?.(); return true; } }, { key: 'Mod-s', preventDefault: true, run: () => { cb.current.onRun?.(); return true; } }]),
          EditorView.updateListener.of(u => {
            if (u.docChanged) cb.current.onChange?.(u.state.doc.toString());
            if (u.selectionSet || u.docChanged) { const p = u.state.selection.main.head, line = u.state.doc.lineAt(p); cb.current.onCursor?.(line.number, p - line.from + 1); }
          }),
        ],
      }),
    });
    if (apiRef) apiRef.current = { setValue: v => view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: v } }) };
    return () => view.destroy();
    // The editor owns its document after mount; `key` on the component resets it per exercise.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <div ref={host} className="h-full min-h-0 overflow-hidden" />;
}
