import { useEffect, useMemo, useState } from 'react';
import { Check, RotateCcw, Search, Star, X } from 'lucide-react';
import { IMAG_TEMPLATES, TEMPLATE_CATEGORIES } from '../../data/templates';
import type { ImagTemplate, SiteConfig, TemplateCategory } from '../../types/site';
import { filterTemplates } from '../../utils/editor';
import { resolveThemeVisuals } from '../../utils/templateSeparation';
import type { StoredDefaultRecord } from '../../utils/defaultTemplateStorage';
import { EditorialImage } from '../EditorialImage';

interface TemplatesModalProps {
  isOpen: boolean;
  activeTemplateId: string;
  siteContent: SiteConfig;
  customDefault: StoredDefaultRecord | null;
  onClose: () => void;
  onSelectTemplate: (template: ImagTemplate) => void;
  onApplyCustomDefault: () => void;
  onClearCustomDefault: () => void;
}

const HERO_LAYOUT_LABELS: Record<'left' | 'center' | 'split', string> = {
  left: 'Portada editorial',
  center: 'Portada centrada',
  split: 'Portada dividida',
};

export function TemplatesModal({
  isOpen,
  activeTemplateId,
  siteContent,
  customDefault,
  onClose,
  onSelectTemplate,
  onApplyCustomDefault,
  onClearCustomDefault,
}: TemplatesModalProps) {
  const [selectedCategory, setSelectedCategory] = useState<'Todas' | TemplateCategory>('Todas');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const filteredTemplates = useMemo(
    () => filterTemplates(IMAG_TEMPLATES, selectedCategory, searchQuery),
    [selectedCategory, searchQuery]
  );

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Galería de 100 plantillas IMAG"
      className="fixed inset-0 z-50 flex flex-col bg-[#0A0A0A]/96 backdrop-blur-md text-[#F5F5F0]"
    >
      {/* Top Header */}
      <div className="shrink-0 border-b border-[#262626] px-5 sm:px-8 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#0D0D0D]">
        <div>
          <p className="text-[10px] tracking-[0.24em] uppercase text-[#C8A97E]">
            IMAG Studio · Colección Editorial
          </p>
          <div className="flex items-baseline gap-3">
            <h2 className="font-serif text-2xl sm:text-3xl font-light text-[#F5F5F0]">
              100 Plantillas Profesionales
            </h2>
            <span
              data-testid="template-match-count"
              className="text-xs text-[#A1A1AA] tabular-nums"
            >
              {filteredTemplates.length} de {IMAG_TEMPLATES.length}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#A1A1AA]">
            Cambia únicamente el diseño, paleta de colores y tipografías sin modificar tus fotos, textos ni enlaces.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative flex-1 sm:w-80">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#A1A1AA]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Buscar estilo, ciudad, paleta..."
              aria-label="Buscar entre las 100 plantillas IMAG"
              className="w-full bg-[#141414] border border-[#262626] pl-9 pr-3 py-2 text-xs text-[#F5F5F0] placeholder:text-[#A1A1AA]/70 focus:outline-none focus:border-[#C8A97E]"
            />
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar galería de plantillas"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center border border-[#262626] text-[#F5F5F0] hover:border-[#C8A97E] hover:text-[#C8A97E] transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Category Filter Strip */}
      <div className="shrink-0 border-b border-[#262626] bg-[#0A0A0A] px-5 sm:px-8 py-3 overflow-x-auto">
        <div
          role="group"
          aria-label="Categorías de plantillas"
          className="flex items-center gap-2 min-w-max"
        >
          <button
            type="button"
            aria-pressed={selectedCategory === 'Todas'}
            onClick={() => setSelectedCategory('Todas')}
            className={`px-3.5 py-1.5 text-xs border transition-colors whitespace-nowrap ${
              selectedCategory === 'Todas'
                ? 'bg-[#C8A97E] text-[#0A0A0A] border-[#C8A97E] font-medium'
                : 'bg-[#141414] text-[#A1A1AA] border-[#262626] hover:text-[#F5F5F0]'
            }`}
          >
            Todas <span className="ml-1 tabular-nums opacity-75">100</span>
          </button>

          {TEMPLATE_CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedCategory(category)}
                className={`px-3.5 py-1.5 text-xs border transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#C8A97E] text-[#0A0A0A] border-[#C8A97E] font-medium'
                    : 'bg-[#141414] text-[#A1A1AA] border-[#262626] hover:text-[#F5F5F0]'
                }`}
              >
                {category} <span className="ml-1 tabular-nums opacity-70">10</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Templates Grid */}
      <div className="flex-1 overflow-y-auto px-5 sm:px-8 py-6 space-y-6">
        {customDefault && (
          <div className="bg-[#141414] border border-[#C8A97E]/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="h-16 w-24 shrink-0 overflow-hidden border border-[#262626] bg-[#0A0A0A]">
                <EditorialImage
                  src={siteContent.hero.imageUrl}
                  alt="Vista previa con tu foto actual"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <p className="inline-flex items-center gap-1.5 text-[10px] tracking-[0.2em] uppercase text-[#C8A97E]">
                  <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                  <span>Tu Plantilla Predeterminada</span>
                </p>
                <h3 className="font-serif text-lg text-[#F5F5F0] truncate">
                  {customDefault.document.templateName}
                </h3>
                <p className="text-[11px] text-[#A1A1AA] truncate">
                  {customDefault.document.theme.displayFont} · {customDefault.document.theme.name} · conserva tus fotos y textos actuales
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onApplyCustomDefault();
                  onClose();
                }}
                className="px-4 py-2 text-xs uppercase tracking-[0.12em] font-medium bg-[#C8A97E] text-[#0A0A0A] hover:bg-[#d6ba93] transition-colors whitespace-nowrap"
              >
                Usar predeterminada
              </button>
              <button
                type="button"
                onClick={onClearCustomDefault}
                title="Restaurar diseño original de fábrica (#001) sin borrar tu contenido"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#262626] text-[#A1A1AA] hover:text-[#F5F5F0] hover:border-[#C8A97E] transition-colors whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Original</span>
              </button>
            </div>
          </div>
        )}

        {filteredTemplates.length === 0 ? (
          <div className="max-w-md mx-auto py-20 text-center">
            <p className="font-serif text-2xl text-[#F5F5F0]">Sin coincidencias</p>
            <p className="mt-2 text-xs text-[#A1A1AA]">
              No encontramos plantillas con "{searchQuery}". Prueba con otra palabra o categoría.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('Todas');
                setSearchQuery('');
              }}
              className="mt-5 px-5 py-2 text-xs uppercase tracking-[0.12em] border border-[#C8A97E] text-[#C8A97E] hover:bg-[#C8A97E] hover:text-[#0A0A0A] transition-colors"
            >
              Ver las 100 plantillas
            </button>
          </div>
        ) : (
          <div
            data-testid="templates-grid"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5"
          >
            {filteredTemplates.map((template) => {
              const isActive = template.id === activeTemplateId;
              const visuals = resolveThemeVisuals(template.theme);

              return (
                <article
                  key={template.id}
                  className={`flex flex-col justify-between bg-[#141414] border transition-colors ${
                    isActive
                      ? 'border-[#C8A97E]'
                      : 'border-[#262626] hover:border-[#C8A97E]/60'
                  }`}
                >
                  {/* Visual Mini Preview using the user's own live siteContent */}
                  <div
                    style={{ backgroundColor: template.theme.bg }}
                    className="relative h-44 overflow-hidden border-b border-[#262626]"
                  >
                    <EditorialImage
                      src={siteContent.hero.imageUrl}
                      alt={template.name}
                      objectPosition="60% center"
                      className="h-full w-full object-cover opacity-75"
                    />
                    <div
                      aria-hidden="true"
                      style={{
                        background:
                          template.theme.mode === 'light'
                            ? `linear-gradient(to top, ${template.theme.bg} 18%, rgba(247,244,238,0.52) 64%, transparent)`
                            : `linear-gradient(to top, ${template.theme.bg} 18%, rgba(10,10,10,0.48) 64%, transparent)`,
                      }}
                      className="absolute inset-0"
                    />

                    {/* Mini Brand + Palette Swatches */}
                    <div className="absolute top-3 inset-x-3 flex items-center justify-between">
                      <span
                        style={{
                          fontFamily: `"${template.theme.displayFont}", Georgia, serif`,
                          color: template.theme.mode === 'light' ? '#141311' : '#F5F5F0',
                          backgroundColor:
                            template.theme.mode === 'light'
                              ? 'rgba(247,244,238,0.88)'
                              : 'rgba(10,10,10,0.78)',
                        }}
                        className="px-2 py-0.5 text-[10px] tracking-[0.22em]"
                      >
                        {siteContent.studioName || 'IMAG'} · #{template.code}
                      </span>

                      <div className="flex items-center gap-1" aria-hidden="true">
                        {[template.theme.bg, template.theme.surface, template.theme.accent].map(
                          (swatch, idx) => (
                            <span
                              key={idx}
                              style={{ backgroundColor: swatch }}
                              className="h-3.5 w-3.5 border border-white/25"
                            />
                          )
                        )}
                      </div>
                    </div>

                    {/* Mini Headline Specimen styled with the template's typography */}
                    <div
                      className={`absolute inset-x-3 bottom-3 ${
                        visuals.sectionAlign === 'center' ? 'text-center' : 'text-left'
                      }`}
                    >
                      <p
                        style={{
                          fontFamily: `"${template.theme.displayFont}", Georgia, serif`,
                          color: template.theme.text,
                          fontWeight: Number(visuals.headingWeight),
                          fontStyle: visuals.headingStyle,
                          textTransform: visuals.headingTransform,
                          letterSpacing: visuals.headingTracking,
                        }}
                        className="text-base leading-tight line-clamp-2"
                      >
                        {siteContent.hero.title}
                      </p>
                    </div>
                  </div>

                  {/* Card Details */}
                  <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-serif text-lg text-[#F5F5F0] truncate">
                          {template.name}
                        </h3>
                        {isActive && (
                          <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.12em] text-[#C8A97E] shrink-0">
                            <Check className="h-3 w-3" aria-hidden="true" />
                            Activa
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-[#A1A1AA]">
                        {template.theme.displayFont} · {template.theme.name}
                      </p>
                      <p className="mt-1 text-[11px] text-[#A1A1AA]/80">
                        {HERO_LAYOUT_LABELS[template.theme.heroLayout]} · {template.category}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onSelectTemplate(template);
                        onClose();
                      }}
                      className={`w-full py-2 text-[11px] uppercase tracking-[0.14em] font-medium border transition-colors ${
                        isActive
                          ? 'bg-[#1D1B17] border-[#C8A97E] text-[#C8A97E]'
                          : 'bg-[#0A0A0A] border-[#262626] text-[#F5F5F0] hover:bg-[#C8A97E] hover:text-[#0A0A0A] hover:border-[#C8A97E]'
                      }`}
                    >
                      {isActive ? 'Diseño activo' : 'Aplicar diseño'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
