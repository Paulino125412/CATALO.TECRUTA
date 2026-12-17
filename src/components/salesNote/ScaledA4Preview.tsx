import { useEffect, useRef, useState } from 'react';
import { type SaleNoteDocumentData } from '../../lib/salesNote';
import { SalesNoteDocument } from '../SalesNoteDocument';

const A4_LOGICAL_WIDTH = 794;
const A4_LOGICAL_MIN_HEIGHT = 1123;

/**
 * Scales the full 794px-wide A4 document (1 page or multi-page) proportionally to fit
 * the available column width with zero horizontal scrolling, centered cleanly.
 */
export function ScaledA4Preview({ note }: { note: SaleNoteDocumentData }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const sheetMeasureRef = useRef<HTMLDivElement>(null);
  const [stageWidth, setStageWidth] = useState(560);
  const [sheetHeight, setSheetHeight] = useState(A4_LOGICAL_MIN_HEIGHT);

  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl || typeof ResizeObserver === 'undefined') return;
    const updateWidth = () => {
      const next = stageEl.clientWidth;
      if (next > 0) setStageWidth(next);
    };
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(stageEl);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const sheetEl = sheetMeasureRef.current;
    if (!sheetEl || typeof ResizeObserver === 'undefined') return;
    const updateHeight = () => {
      const h = sheetEl.offsetHeight;
      if (h > 0) setSheetHeight(Math.max(A4_LOGICAL_MIN_HEIGHT, h));
    };
    updateHeight();
    const ro = new ResizeObserver(updateHeight);
    ro.observe(sheetEl);
    return () => ro.disconnect();
  }, [note]);

  const scale = Math.min(1, Math.max(0.32, stageWidth / A4_LOGICAL_WIDTH));
  const scaledW = Math.round(A4_LOGICAL_WIDTH * scale);
  const scaledH = Math.ceil(sheetHeight * scale);

  return (
    <div
      ref={stageRef}
      data-testid="sales-note-preview-stage"
      className="sales-note-scale-outer w-full flex justify-center overflow-hidden"
    >
      <div
        className="relative shrink-0 shadow-[0_4px_20px_rgba(43,43,43,0.08)] ring-1 ring-[#DDDDDD] rounded-[2px] bg-[#F3F3F3] overflow-hidden print:shadow-none print:ring-0 print:rounded-none"
        style={{ width: `${scaledW}px`, height: `${scaledH}px` }}
      >
        <div
          ref={sheetMeasureRef}
          className="sales-note-scale-inner origin-top-left"
          style={{
            width: `${A4_LOGICAL_WIDTH}px`,
            transform: `scale(${scale})`,
          }}
        >
          <SalesNoteDocument id="sales-note-printable" note={note} />
        </div>
      </div>
    </div>
  );
}
