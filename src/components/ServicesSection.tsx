import { ArrowUpRight } from 'lucide-react';
import type {
  CardSurfaceStyle,
  SectionAlignStyle,
  ServiceItem,
  ServicesLayoutStyle,
} from '../types/site';
import { buildWhatsAppUrl } from '../utils/studio';
import { ScrollReveal } from './ScrollReveal';
import { EditableText } from './editor/EditableText';

interface ServicesSectionProps {
  kicker: string;
  heading: string;
  description: string;
  services: readonly ServiceItem[];
  whatsappNumber: string;
  servicesLayout?: ServicesLayoutStyle;
  sectionAlign?: SectionAlignStyle;
  cardStyle?: CardSurfaceStyle;
  isEditing: boolean;
  onUpdateSectionCopy: (
    patch: Partial<{ kicker: string; heading: string; description: string }>
  ) => void;
  onUpdateService: (
    id: string,
    patch: Partial<Pick<ServiceItem, 'title' | 'description' | 'detail'>>
  ) => void;
}

export function ServicesSection({
  kicker,
  heading,
  description,
  services,
  whatsappNumber,
  servicesLayout = 'grid2',
  sectionAlign = 'left',
  cardStyle = 'bordered',
  isEditing,
  onUpdateSectionCopy,
  onUpdateService,
}: ServicesSectionProps) {
  const servicesGridClass =
    servicesLayout === 'grid4'
      ? 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5'
      : servicesLayout === 'stacked'
        ? 'flex flex-col gap-5 max-w-4xl mx-auto'
        : 'grid grid-cols-1 md:grid-cols-2 gap-6';
  return (
    <section
      id="servicios"
      style={{
        backgroundColor: 'var(--imag-bg)',
        borderColor: 'var(--imag-border)',
      }}
      className="py-24 md:py-32 border-t"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10">
        {/* Section Header */}
        <div
          className={
            sectionAlign === 'center'
              ? 'max-w-2xl mx-auto text-center mb-14 md:mb-16'
              : 'max-w-2xl mb-14 md:mb-16'
          }
        >
          <EditableText
            as="p"
            value={kicker}
            isEditing={isEditing}
            label="etiqueta de servicios"
            onChange={(val) => onUpdateSectionCopy({ kicker: val })}
            className="text-xs tracking-[0.22em] uppercase text-[var(--imag-accent)] mb-3"
          />
          <EditableText
            as="h2"
            value={heading}
            isEditing={isEditing}
            label="título de servicios"
            onChange={(val) => onUpdateSectionCopy({ heading: val })}
            className="imag-display-heading text-[var(--imag-section-title-size)] text-[var(--imag-text)] leading-[1.08] [text-wrap:balance]"
          />
          <EditableText
            as="p"
            value={description}
            isEditing={isEditing}
            label="descripción de servicios"
            multiline
            onChange={(val) => onUpdateSectionCopy({ description: val })}
            className="mt-4 text-sm sm:text-[15px] text-[var(--imag-muted)] leading-relaxed"
          />
        </div>

        {/* Service Cards */}
        <div className={servicesGridClass}>
          {services.map((service, index) => {
            const whatsappUrl = buildWhatsAppUrl(whatsappNumber, service.whatsappMessage);

            return (
              <ScrollReveal key={service.id} delayMs={index * 55} className="h-full">
                <article
                  style={{
                    backgroundColor:
                      cardStyle === 'minimal' ? 'transparent' : 'var(--imag-surface)',
                    borderColor: 'var(--imag-border)',
                    borderRadius: 'var(--imag-radius)',
                    boxShadow: 'var(--imag-card-shadow)',
                  }}
                  className={`group h-full flex flex-col justify-between p-7 sm:p-9 transition-all duration-300 ${
                    cardStyle === 'minimal'
                      ? 'border-t border-b-0 border-x-0 px-0 sm:px-0 hover:border-[var(--imag-accent)]'
                      : cardStyle === 'elevated'
                        ? 'border hover:border-[var(--imag-accent)] hover:-translate-y-1'
                        : 'border hover:border-[var(--imag-accent)]'
                  }`}
                >
                  <div>
                    <span
                      style={{ color: 'var(--imag-accent)' }}
                      className="font-editorial text-lg tabular-nums block mb-5"
                    >
                      {service.number}
                    </span>

                    <EditableText
                      as="h3"
                      value={service.title}
                      isEditing={isEditing}
                      label={`título del servicio ${service.title}`}
                      onChange={(val) => onUpdateService(service.id, { title: val })}
                      className="font-editorial text-2xl sm:text-3xl font-normal text-[var(--imag-text)] leading-snug"
                    />

                    <EditableText
                      as="p"
                      value={service.description}
                      isEditing={isEditing}
                      label={`descripción de ${service.title}`}
                      multiline
                      onChange={(val) => onUpdateService(service.id, { description: val })}
                      className="mt-4 text-sm sm:text-[15px] text-[var(--imag-muted)] leading-relaxed"
                    />

                    <EditableText
                      as="p"
                      value={service.detail}
                      isEditing={isEditing}
                      label={`detalle de ${service.title}`}
                      multiline
                      onChange={(val) => onUpdateService(service.id, { detail: val })}
                      className="mt-4 text-xs text-[var(--imag-muted)] opacity-80 tracking-wide"
                    />
                  </div>

                  <div
                    style={{ borderColor: 'var(--imag-border)' }}
                    className="mt-8 pt-6 border-t flex items-center justify-between"
                  >
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-xs sm:text-[13px] font-medium tracking-[0.1em] uppercase text-[var(--imag-text)] group-hover:text-[var(--imag-accent)] transition-colors duration-200 whitespace-nowrap focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--imag-accent)]"
                    >
                      <span>Consultar disponibilidad</span>
                      <ArrowUpRight
                        className="h-4 w-4 stroke-[1.5] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                        aria-hidden="true"
                      />
                    </a>
                  </div>
                </article>
              </ScrollReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
