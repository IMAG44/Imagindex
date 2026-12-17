import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  Eye,
  Gauge,
  LayoutGrid,
  Monitor,
  Pencil,
  Redo2,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
  Star,
  Undo2,
} from 'lucide-react';
import { formatBytesShort, type PageWeightReport } from '../../utils/imageOptimization';

interface StudioToolbarProps {
  templateName: string;
  isEditing: boolean;
  viewport: 'desktop' | 'mobile';
  canUndo: boolean;
  canRedo: boolean;
  hasCustomDefault: boolean;
  defaultJustSaved: boolean;
  mobileInspectorOpen: boolean;
  pageWeight: PageWeightReport;
  onToggleMode: (editing: boolean) => void;
  onSetViewport: (viewport: 'desktop' | 'mobile') => void;
  onOpenTemplates: () => void;
  onOpenExport: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onSaveAsDefault: () => void;
  onResetDefault: () => void;
  onToggleMobileInspector: () => void;
}

export function StudioToolbar({
  templateName,
  isEditing,
  viewport,
  canUndo,
  canRedo,
  hasCustomDefault,
  defaultJustSaved,
  mobileInspectorOpen,
  pageWeight,
  onToggleMode,
  onSetViewport,
  onOpenTemplates,
  onOpenExport,
  onUndo,
  onRedo,
  onSaveAsDefault,
  onResetDefault,
  onToggleMobileInspector,
}: StudioToolbarProps) {
  const [weightMenuOpen, setWeightMenuOpen] = useState(false);
  const weightMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!weightMenuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (weightMenuRef.current && !weightMenuRef.current.contains(event.target as Node)) {
        setWeightMenuOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setWeightMenuOpen(false);
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [weightMenuOpen]);

  if (!isEditing) {
    return (
      <div className="fixed bottom-5 left-5 z-50 flex items-center gap-2">
        <button
          type="button"
          onClick={() => onToggleMode(true)}
          className="inline-flex items-center gap-2 h-11 px-4 text-xs font-medium uppercase tracking-[0.12em] bg-[#0A0A0A]/92 backdrop-blur-md border border-[#C8A97E] text-[#F5F5F0] hover:bg-[#C8A97E] hover:text-[#0A0A0A] shadow-lg transition-colors whitespace-nowrap"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Editar sitio</span>
        </button>
      </div>
    );
  }

  const dotClass =
    pageWeight.status === 'red'
      ? 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.65)]'
      : pageWeight.status === 'yellow'
        ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.6)]'
        : 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]';

  const statusTextClass =
    pageWeight.status === 'red'
      ? 'text-rose-400'
      : pageWeight.status === 'yellow'
        ? 'text-amber-300'
        : 'text-emerald-300';

  return (
    <div
      role="toolbar"
      aria-label="Barra de herramientas de IMAG Studio"
      className="sticky top-0 z-40 h-14 bg-[#090909] border-b border-[#262626] px-3 sm:px-5 flex items-center justify-between gap-2 sm:gap-3 text-[#F5F5F0]"
    >
      {/* Left: Brand & Active Template */}
      <div className="flex items-center gap-3 min-w-0">
        <span className="font-serif text-lg tracking-[0.22em] text-[#F5F5F0] whitespace-nowrap shrink-0">
          IMAG{' '}
          <span className="text-[10px] font-sans tracking-[0.18em] uppercase text-[#C8A97E] ml-0.5">
            Studio
          </span>
        </span>
        <span aria-hidden="true" className="hidden xl:inline text-[#262626]">
          /
        </span>
        <span className="hidden xl:inline text-xs text-[#A1A1AA] truncate max-w-[160px]">
          {templateName}
        </span>
      </div>

      {/* Center: 100 Templates + Save Default + Viewport + Undo/Redo */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenTemplates}
          className="inline-flex items-center gap-1.5 h-8 px-2.5 sm:px-3 text-xs font-medium border border-[#C8A97E]/60 bg-[#161411] text-[#F5F5F0] hover:bg-[#C8A97E] hover:text-[#0A0A0A] transition-colors whitespace-nowrap"
        >
          <LayoutGrid className="h-3.5 w-3.5 text-[#C8A97E]" aria-hidden="true" />
          <span>100 Plantillas</span>
        </button>

        <button
          type="button"
          onClick={onSaveAsDefault}
          title="Guardar esta página actual como tu plantilla predeterminada"
          className={`inline-flex items-center gap-1.5 h-8 px-2.5 sm:px-3 text-xs font-medium border transition-colors whitespace-nowrap ${
            defaultJustSaved
              ? 'border-[#C8A97E] bg-[#C8A97E] text-[#0A0A0A]'
              : hasCustomDefault
                ? 'border-[#C8A97E]/70 bg-[#1A1712] text-[#C8A97E] hover:bg-[#C8A97E] hover:text-[#0A0A0A]'
                : 'border-[#262626] bg-[#141414] text-[#F5F5F0] hover:border-[#C8A97E] hover:text-[#C8A97E]'
          }`}
        >
          {defaultJustSaved ? (
            <>
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Guardada</span>
            </>
          ) : (
            <>
              <Star
                className={`h-3.5 w-3.5 ${hasCustomDefault ? 'fill-current' : ''}`}
                aria-hidden="true"
              />
              <span>Predeterminada</span>
            </>
          )}
        </button>

        {/* Viewport Switcher (Desktop only) */}
        <div
          role="group"
          aria-label="Tamaño de vista previa"
          className="hidden md:flex items-center border border-[#262626] bg-[#141414]"
        >
          <button
            type="button"
            aria-pressed={viewport === 'desktop'}
            aria-label="Vista de escritorio"
            onClick={() => onSetViewport('desktop')}
            className={`h-8 w-8 inline-flex items-center justify-center transition-colors ${
              viewport === 'desktop'
                ? 'bg-[#262626] text-[#C8A97E]'
                : 'text-[#A1A1AA] hover:text-[#F5F5F0]'
            }`}
          >
            <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-pressed={viewport === 'mobile'}
            aria-label="Vista móvil"
            onClick={() => onSetViewport('mobile')}
            className={`h-8 w-8 inline-flex items-center justify-center transition-colors ${
              viewport === 'mobile'
                ? 'bg-[#262626] text-[#C8A97E]'
                : 'text-[#A1A1AA] hover:text-[#F5F5F0]'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Undo / Redo / Restore Default */}
        <div className="hidden sm:flex items-center gap-1">
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            aria-label="Deshacer último cambio"
            className="h-8 w-8 inline-flex items-center justify-center border border-[#262626] text-[#A1A1AA] hover:text-[#F5F5F0] hover:border-[#C8A97E]/60 disabled:opacity-30 transition-colors"
          >
            <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            aria-label="Rehacer cambio"
            className="h-8 w-8 inline-flex items-center justify-center border border-[#262626] text-[#A1A1AA] hover:text-[#F5F5F0] hover:border-[#C8A97E]/60 disabled:opacity-30 transition-colors"
          >
            <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onResetDefault}
            aria-label={
              hasCustomDefault
                ? 'Cargar tu plantilla predeterminada guardada'
                : 'Restablecer página predeterminada IMAG'
            }
            title={
              hasCustomDefault
                ? 'Cargar tu plantilla predeterminada guardada'
                : 'Restablecer página predeterminada IMAG'
            }
            className="h-8 w-8 inline-flex items-center justify-center border border-[#262626] text-[#A1A1AA] hover:text-[#F5F5F0] hover:border-[#C8A97E]/60 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Right: Weight Traffic Light + Preview + Mobile Panel + Export */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Compact Page Weight Traffic Light */}
        <div ref={weightMenuRef} className="relative hidden md:block">
          <button
            type="button"
            data-testid="page-weight-indicator"
            aria-expanded={weightMenuOpen}
            aria-label={`Peso estimado de la página: ${pageWeight.formattedTotal}, ${pageWeight.formatted4gTime}`}
            title={`Peso estimado: ${pageWeight.formattedTotal} (${pageWeight.statusLabel}) · ${pageWeight.formatted4gTime}`}
            onClick={() => setWeightMenuOpen((prev) => !prev)}
            className="h-8 px-2.5 inline-flex items-center gap-2 text-xs border border-[#262626] bg-[#141414] hover:border-[#C8A97E]/60 transition-colors whitespace-nowrap tabular-nums"
          >
            <span
              aria-hidden="true"
              data-weight-status={pageWeight.status}
              className={`h-2 w-2 rounded-full shrink-0 ${dotClass}`}
            />
            <span className="text-[#F5F5F0] font-medium">{pageWeight.formattedTotal}</span>
            <span className="hidden xl:inline text-[11px] text-[#A1A1AA]">
              · {pageWeight.formatted4gTime}
            </span>
          </button>

          {weightMenuOpen && (
            <div
              data-testid="page-weight-popover"
              role="dialog"
              aria-label="Detalle de peso y velocidad de carga"
              className="absolute right-0 mt-2 w-72 bg-[#111111] border border-[#2A2A2A] shadow-2xl p-4 z-50 text-left space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Gauge className="h-3.5 w-3.5 text-[#C8A97E]" aria-hidden="true" />
                  <span className="text-[11px] uppercase tracking-[0.14em] text-[#C8A97E]">
                    Peso de página
                  </span>
                </div>
                <span className={`text-xs font-medium ${statusTextClass}`}>
                  {pageWeight.statusLabel}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 bg-[#171717] border border-[#262626] p-2.5">
                <div>
                  <span className="block text-[10px] uppercase tracking-[0.1em] text-[#A1A1AA]">
                    Total estimado
                  </span>
                  <span className="text-sm font-medium text-[#F5F5F0] tabular-nums">
                    {pageWeight.formattedTotal}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase tracking-[0.1em] text-[#A1A1AA]">
                    Carga en 4G
                  </span>
                  <span className="text-sm font-medium text-[#F5F5F0] tabular-nums">
                    {pageWeight.formatted4gTime}
                  </span>
                </div>
              </div>

              {pageWeight.heaviestImage && (
                <div className="text-xs border-t border-[#262626] pt-2.5">
                  <span className="block text-[10px] uppercase tracking-[0.1em] text-[#A1A1AA]">
                    Imagen más pesada
                  </span>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className="text-[#F5F5F0] truncate">
                      {pageWeight.heaviestImage.label}
                    </span>
                    <span className="text-[#C8A97E] font-medium tabular-nums shrink-0">
                      {formatBytesShort(pageWeight.heaviestImage.bytes)}
                    </span>
                  </div>
                  <span className="text-[10px] text-[#A1A1AA]">
                    {pageWeight.heaviestImage.section}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between text-[10px] text-[#A1A1AA] border-t border-[#262626] pt-2">
                <span className="inline-flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  &lt; 3 MB
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                  3–8 MB
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                  &gt; 8 MB
                </span>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleMobileInspector}
          aria-expanded={mobileInspectorOpen}
          aria-label="Abrir panel de edición"
          className={`lg:hidden h-8 px-2.5 inline-flex items-center gap-1.5 text-xs border transition-colors ${
            mobileInspectorOpen
              ? 'border-[#C8A97E] text-[#C8A97E] bg-[#1A1814]'
              : 'border-[#262626] text-[#F5F5F0]'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Panel</span>
        </button>

        <button
          type="button"
          onClick={() => onToggleMode(false)}
          className="h-8 px-3 inline-flex items-center gap-1.5 text-xs border border-[#262626] text-[#F5F5F0] hover:border-[#C8A97E] hover:text-[#C8A97E] transition-colors whitespace-nowrap"
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Vista previa</span>
        </button>

        <button
          type="button"
          onClick={onOpenExport}
          className="h-8 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.08em] bg-[#C8A97E] text-[#0A0A0A] hover:bg-[#d6ba93] transition-colors whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Exportar</span>
        </button>
      </div>
    </div>
  );
}
