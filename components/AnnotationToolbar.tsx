import React, { useEffect, useRef, useState } from 'react';
import { Highlighter, StickyNote, Underline, X } from 'lucide-react';
import { AnnotationKind } from '../utils/annotations';

export interface AnnotationToolbarProps {
  /** Viewport coordinates of the selection's top-left corner. */
  x: number;
  y: number;
  onApply: (kind: AnnotationKind, noteText?: string) => void;
  onClose: () => void;
}

/**
 * Floating toolbar shown over a text selection in the A4 preview. Notes take a
 * second step (an inline textarea) because the note body is the whole point.
 */
const AnnotationToolbar: React.FC<AnnotationToolbarProps> = ({
  x,
  y,
  onApply,
  onClose,
}) => {
  const [isNoteOpen, setIsNoteOpen] = useState(false);
  const [noteText, setNoteText] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (isNoteOpen) textareaRef.current?.focus();
  }, [isNoteOpen]);

  const buttonClass =
    'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap';

  return (
    <div
      className="no-print fixed z-[120] -translate-x-1/2 -translate-y-full"
      style={{ left: x, top: y - 8 }}
      role="toolbar"
      aria-label="Açıklama araçları"
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className="flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1 shadow-xl">
        {isNoteOpen ? (
          <div className="flex flex-col gap-2 p-1.5 w-64">
            <textarea
              ref={textareaRef}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  if (noteText.trim()) onApply('note', noteText);
                }
                if (e.key === 'Escape') onClose();
              }}
              rows={3}
              placeholder="Not metni..."
              className="w-full resize-none rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <div className="flex justify-end gap-1">
              <button onClick={onClose} className={buttonClass}>
                İptal
              </button>
              <button
                onClick={() => onApply('note', noteText)}
                disabled={!noteText.trim()}
                className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-slate-900 dark:bg-indigo-600 text-white disabled:opacity-40"
              >
                Not ekle
              </button>
            </div>
          </div>
        ) : (
          <>
            <button
              onClick={() => onApply('highlight')}
              className={buttonClass}
              title="Vurgula"
            >
              <Highlighter size={13} /> Vurgula
            </button>
            <button
              onClick={() => onApply('underline')}
              className={buttonClass}
              title="Altını çiz"
            >
              <Underline size={13} /> Altını çiz
            </button>
            <button
              onClick={() => setIsNoteOpen(true)}
              className={buttonClass}
              title="Not ekle"
            >
              <StickyNote size={13} /> Not
            </button>
            <button
              onClick={onClose}
              aria-label="Araçları kapat"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X size={13} />
            </button>
          </>
        )}
      </div>
    </div>
  );
};

export default AnnotationToolbar;
