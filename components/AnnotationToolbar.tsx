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
    'flex items-center gap-1.5 px-2 py-1.5 text-[12px] font-medium text-ink-2 hover:bg-paper-2 whitespace-nowrap';

  return (
    <div
      className="no-print fixed z-[120] -translate-x-1/2 -translate-y-full"
      style={{ left: x, top: y - 8 }}
      role="toolbar"
      aria-label="Açıklama araçları"
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className="flex items-center gap-1 border-2 border-ink bg-plate p-1 shadow-[4px_4px_0_var(--color-paper-3)]">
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
              placeholder="Not metni…"
              className="t-input h-auto w-full resize-none py-1.5 text-[12px]"
            />
            <div className="flex justify-end gap-1">
              <button onClick={onClose} className={buttonClass}>
                İptal
              </button>
              <button
                onClick={() => onApply('note', noteText)}
                disabled={!noteText.trim()}
                className="t-btn t-btn--primary px-2.5 py-1.5 text-[12px]"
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
              className="p-1.5 text-muted hover:bg-paper-2 hover:text-ink"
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
