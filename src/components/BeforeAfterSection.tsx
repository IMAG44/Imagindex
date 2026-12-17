import { useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { Camera, MoveHorizontal } from 'lucide-react';
import type { BeforeAfterSectionConfig, SectionAlignStyle } from '../types/site';
import { EditorialImage } from './EditorialImage';
import { EditableText } from './editor/EditableText';

interface BeforeAfterSectionProps {
  section: BeforeAfterSectionConfig;
  sectionAlign?: SectionAlignStyle;
  protectImages?: boolean;
  isEditing: boolean;
  onUpdateSection: (patch: Partial<BeforeAfterSectionConfig>) => void;
  onEditPhoto?: (slot: 'before' | 'after') => void;
}

export function BeforeAfterSection({
  section,
  sectionAlign = 'left',
  protectImages = false,
  isEditing,
  onUpdateSection,
  onEditPhoto,
}: BeforeAfterSectionProps) {
  const [splitPercent, setSplitPercent] = useState(50);
  const [dragging, setDragging] = useState(false);
  const frameRef = useRef<HTMLDivElement | null>(null);

  if (!section.enabled) return null;

  const updateFromClientX = (clientX: number) => {
    const el = frameRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width) return;
    const rawPct = ((clientX - rect.left) / rect.width) * 100;
    const clamped = Math.min(96, Math.max(4, Math.round(rawPct)));
    setSplitPercent(clamped);
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement)?.closest('button[data-editor-photo-btn="true"]')) {
      return;
    }
    setDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
    updateFromClientX(event.clientX);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    updateFromClientX(event.clientX);
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    setDragging(false);
    event.currentTarget.releasePointerCapture(event.pointerId);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      setSplitPercent((prev) => Math.max(4, prev - 5));
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      setSplitPercent((prev) => Math.min(96, prev + 5));
    }
  };

  return (
    <section
      id="antes-despues"
      data-testid="before-after-section"
      style={{
        backgroundColor: 'var(--imag-bg)',
        borderColor: 'var(--imag-border)',
      }}
      className="py-24 md:py-28 border-t"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10">
        {/* Section Header */}
        <div
          className={
            sectionAlign === 'center'
              ? 'max-w-2xl mx-auto text-center mb-12'
              : 'max-w-xl mb-12'
          }
        >
          <EditableText
            as="p"
            value={section.kicker}
            isEditing={isEditing}
            label="etiqueta antes y después"
            onChange={(val) => onUpdateSection({ kicker: val })}
            className="text-xs tracking-[0.22em] uppercase text-[var(--imag-accent)] mb-3"
          />
          <EditableText
            as="h2"
            value={section.heading}
            isEditing={isEditing}
            label="título antes y después"
            onChange={(val) => onUpdateSection({ heading: val })}
            className="imag-display-heading text-[var(--imag-section-title-size)] text-[var(--imag-text)] leading-[1.08] [text-wrap:balance]"
          />
          <EditableText
            as="p"
            value={section.description}
            isEditing={isEditing}
            label="descripción antes y después"
            multiline
            onChange={(val) => onUpdateSection({ description: val })}
            className="mt-4 text-sm sm:text-[15px] text-[var(--imag-muted)] leading-relaxed"
          />
        </div>

        {/* Draggable Comparison Viewport */}
        <div
          ref={frameRef}
          data-testid="before-after-frame"
          role="slider"
          tabIndex={0}
          aria-label="Comparador interactivo de fotografía antes y después"
          aria-valuemin={4}
          aria-valuemax={96}
          aria-valuenow={splitPercent}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={() => setDragging(false)}
          onKeyDown={handleKeyDown}
          style={{
            borderColor: 'var(--imag-border)',
            borderRadius: 'var(--imag-radius)',
            backgroundColor: 'var(--imag-surface)',
          }}
          className="relative w-full aspect-[16/10] max-h-[640px] overflow-hidden border select-none touch-none cursor-ew-resize focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--imag-accent)]"
        >
          {/* Base Layer: AFTER (Edición final) */}
          <EditorialImage
            src={section.afterImageUrl}
            alt={section.afterLabel}
            loading="lazy"
            protectImages={protectImages}
            fallbackLabel={section.afterLabel}
            className="h-full w-full object-cover pointer-events-none"
          />

          {/* Clipped Overlay Layer: BEFORE (Toma original) */}
          <div
            data-testid="before-after-overlay"
            style={{ clipPath: `inset(0 ${100 - splitPercent}% 0 0)` }}
            className="absolute inset-0 pointer-events-none"
          >
            <EditorialImage
              src={section.beforeImageUrl}
              alt={section.beforeLabel}
              loading="lazy"
              protectImages={protectImages}
              fallbackLabel={section.beforeLabel}
              className="h-full w-full object-cover"
            />
          </div>

          {/* Subtle Corner Labels */}
          <div className="pointer-events-none absolute top-4 left-4 z-10 px-3 py-1 bg-[#0A0A0A]/75 backdrop-blur-sm text-[11px] tracking-[0.14em] uppercase text-[#F5F5F0]">
            {section.beforeLabel}
          </div>
          <div className="pointer-events-none absolute top-4 right-4 z-10 px-3 py-1 bg-[#0A0A0A]/75 backdrop-blur-sm text-[11px] tracking-[0.14em] uppercase text-[#C8A97E]">
            {section.afterLabel}
          </div>

          {/* Editor Photo Swap Triggers */}
          {isEditing && onEditPhoto && (
            <>
              <button
                type="button"
                data-editor-photo-btn="true"
                onClick={() => onEditPhoto('before')}
                className="absolute bottom-4 left-4 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] uppercase tracking-[0.1em] bg-[#0A0A0A]/85 border border-[#C8A97E] text-[#F5F5F0] hover:bg-[#C8A97E] hover:text-[#0A0A0A] transition-colors"
              >
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cambiar foto Antes</span>
              </button>
              <button
                type="button"
                data-editor-photo-btn="true"
                onClick={() => onEditPhoto('after')}
                className="absolute bottom-4 right-4 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] uppercase tracking-[0.1em] bg-[#0A0A0A]/85 border border-[#C8A97E] text-[#F5F5F0] hover:bg-[#C8A97E] hover:text-[#0A0A0A] transition-colors"
              >
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cambiar foto Después</span>
              </button>
            </>
          )}

          {/* Hairline Vertical Divider & Editorial Drag Handle */}
          <div
            aria-hidden="true"
            data-testid="before-after-handle"
            style={{ left: `${splitPercent}%` }}
            className="pointer-events-none absolute inset-y-0 -translate-x-1/2 z-10 flex items-center justify-center"
          >
            <div className="h-full w-px bg-[#F5F5F0]/85 shadow-[0_0_12px_rgba(0,0,0,0.75)]" />
            <div className="absolute h-11 w-11 rounded-full bg-[#0A0A0A]/88 border border-[#C8A97E] text-[#F5F5F0] flex items-center justify-center shadow-lg">
              <MoveHorizontal className="h-4 w-4" />
            </div>
          </div>
        </div>

        {/* Quiet Metadata Footer */}
        <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[var(--imag-muted)]">
          <span>{section.caption || 'Arrastra el divisor para comparar la edición.'}</span>
          <span className="tabular-nums">
            {splitPercent}% {section.beforeLabel} · {100 - splitPercent}% {section.afterLabel}
          </span>
        </div>
      </div>
    </section>
  );
}
