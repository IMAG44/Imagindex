import {
  ArrowUpRight,
  Clock,
  ExternalLink,
  Images,
  MapPin,
  MessageCircle,
  PenTool,
} from 'lucide-react';
import type { InvitationSpecimen } from '../types/site';
import { buildWhatsAppUrl } from '../utils/studio';
import { ScrollReveal } from './ScrollReveal';
import { EditableText } from './editor/EditableText';

interface DigitalInvitationsSectionProps {
  kicker: string;
  heading: string;
  description: string;
  demoUrl: string;
  whatsappNumber: string;
  whatsappMessage: string;
  specimen: InvitationSpecimen;
  isEditing: boolean;
  onUpdateInvitations: (
    patch: Partial<{
      kicker: string;
      heading: string;
      description: string;
      specimen: Partial<InvitationSpecimen>;
    }>
  ) => void;
}

const INVITATION_BENEFITS = [
  {
    icon: PenTool,
    title: 'Diseño a medida',
    description: 'Dirección tipográfica y cromática alineada a la identidad de tu celebración.',
  },
  {
    icon: MessageCircle,
    title: 'Confirmación RSVP directo a WhatsApp',
    description: 'Tus invitados confirman asistencia en un toque, sin registros complejos.',
  },
  {
    icon: MapPin,
    title: 'Mapa GPS integrado',
    description: 'Accesos directos a ceremonia y recepción para llegar sin contratiempos.',
  },
  {
    icon: Clock,
    title: 'Cuenta regresiva',
    description: 'Reloj en tiempo real que anticipa cada momento hasta el gran día.',
  },
  {
    icon: Images,
    title: 'Galería de fotos',
    description: 'Integra tu sesión previa editorial con carga rápida en cualquier dispositivo.',
  },
] as const;

export function DigitalInvitationsSection({
  kicker,
  heading,
  description,
  demoUrl,
  whatsappNumber,
  whatsappMessage,
  specimen,
  isEditing,
  onUpdateInvitations,
}: DigitalInvitationsSectionProps) {
  const whatsappUrl = buildWhatsAppUrl(whatsappNumber, whatsappMessage);

  return (
    <section
      id="invitaciones"
      style={{
        backgroundColor: 'var(--imag-bg)',
        borderColor: 'var(--imag-border)',
      }}
      className="py-24 md:py-32 border-t"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10">
        <ScrollReveal
          className="relative overflow-hidden border p-7 sm:p-11 lg:p-16"
        >
          <div
            style={{
              backgroundColor: 'var(--imag-surface)',
              borderColor: 'color-mix(in srgb, var(--imag-accent) 40%, transparent)',
              borderRadius: 'var(--imag-radius)',
            }}
            className="absolute inset-0 border -z-10"
            aria-hidden="true"
          />

          <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
            {/* Left Column: Copy, Benefits & Actions */}
            <div className="lg:col-span-7">
              <EditableText
                as="p"
                value={kicker}
                isEditing={isEditing}
                label="etiqueta invitaciones digitales"
                onChange={(val) => onUpdateInvitations({ kicker: val })}
                className="text-xs tracking-[0.24em] uppercase text-[var(--imag-accent)] mb-3"
              />

              <EditableText
                as="h2"
                value={heading}
                isEditing={isEditing}
                label="título invitaciones digitales"
                multiline
                onChange={(val) => onUpdateInvitations({ heading: val })}
                className="imag-display-heading text-[var(--imag-section-title-size)] text-[var(--imag-text)] leading-[1.09] [text-wrap:balance]"
              />

              <EditableText
                as="p"
                value={description}
                isEditing={isEditing}
                label="descripción invitaciones digitales"
                multiline
                onChange={(val) => onUpdateInvitations({ description: val })}
                className="mt-5 text-sm sm:text-[15px] text-[var(--imag-muted)] leading-relaxed max-w-2xl"
              />

              {/* Benefits List */}
              <ul className="mt-8 space-y-4">
                {INVITATION_BENEFITS.map((benefit) => {
                  const Icon = benefit.icon;
                  return (
                    <li
                      key={benefit.title}
                      style={{ borderColor: 'var(--imag-border)' }}
                      className="flex items-start gap-4 pb-4 border-b last:border-b-0 last:pb-0"
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          backgroundColor: 'var(--imag-bg)',
                          borderColor: 'color-mix(in srgb, var(--imag-accent) 45%, transparent)',
                          color: 'var(--imag-accent)',
                          borderRadius: 'var(--imag-radius)',
                        }}
                        className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center border"
                      >
                        <Icon className="h-4 w-4 stroke-[1.5]" />
                      </span>
                      <div>
                        <p className="text-sm font-medium text-[var(--imag-text)]">
                          {benefit.title}
                        </p>
                        <p className="mt-0.5 text-xs sm:text-[13px] text-[var(--imag-muted)] leading-relaxed">
                          {benefit.description}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {/* Dual CTA Buttons */}
              <div className="mt-10 flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
                <a
                  href={demoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    backgroundColor: 'var(--imag-accent)',
                    color: 'var(--imag-accent-ink)',
                    borderRadius: 'var(--imag-radius)',
                  }}
                  className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 text-xs sm:text-[13px] font-medium tracking-[0.12em] uppercase hover:opacity-90 transition-opacity duration-200 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--imag-accent)]"
                >
                  <span>Ver ejemplo en vivo</span>
                  <ExternalLink className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
                </a>

                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    borderColor: 'var(--imag-border)',
                    color: 'var(--imag-text)',
                    borderRadius: 'var(--imag-radius)',
                  }}
                  className="inline-flex items-center justify-center gap-2 px-7 py-3.5 text-xs sm:text-[13px] font-medium tracking-[0.12em] uppercase border hover:border-[var(--imag-accent)] hover:text-[var(--imag-accent)] transition-colors duration-200 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--imag-accent)]"
                >
                  <span>Pedir mi invitación</span>
                  <ArrowUpRight className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                </a>
              </div>
            </div>

            {/* Right Column: Editorial Digital Invitation Preview Specimen */}
            <div className="lg:col-span-5">
              <div
                style={{
                  backgroundColor: 'var(--imag-bg)',
                  borderColor: 'var(--imag-border)',
                  borderRadius: 'var(--imag-radius)',
                }}
                className="border p-6 sm:p-8"
              >
                <div
                  style={{
                    borderColor: 'color-mix(in srgb, var(--imag-accent) 40%, transparent)',
                  }}
                  className="border px-6 py-9 sm:px-8 sm:py-11 text-center"
                >
                  <EditableText
                    as="p"
                    value={specimen.kicker}
                    isEditing={isEditing}
                    label="encabezado de muestra"
                    onChange={(val) => onUpdateInvitations({ specimen: { kicker: val } })}
                    className="text-[10px] tracking-[0.3em] uppercase text-[var(--imag-accent)]"
                  />

                  <EditableText
                    as="p"
                    value={specimen.coupleNames}
                    isEditing={isEditing}
                    label="nombres en muestra"
                    onChange={(val) => onUpdateInvitations({ specimen: { coupleNames: val } })}
                    className="mt-5 font-editorial text-4xl sm:text-5xl font-light text-[var(--imag-text)] tracking-wide"
                  />

                  <div
                    style={{ backgroundColor: 'var(--imag-accent)' }}
                    className="my-6 mx-auto h-px w-12 opacity-50"
                    aria-hidden="true"
                  />

                  <EditableText
                    as="p"
                    value={specimen.dateLabel}
                    isEditing={isEditing}
                    label="fecha de muestra"
                    onChange={(val) => onUpdateInvitations({ specimen: { dateLabel: val } })}
                    className="text-xs tracking-[0.2em] uppercase text-[var(--imag-text)] opacity-85"
                  />
                  <EditableText
                    as="p"
                    value={specimen.venueLabel}
                    isEditing={isEditing}
                    label="lugar de muestra"
                    onChange={(val) => onUpdateInvitations({ specimen: { venueLabel: val } })}
                    className="mt-2 text-xs text-[var(--imag-muted)]"
                  />

                  {/* Countdown Specimen */}
                  <div
                    style={{ borderColor: 'var(--imag-border)' }}
                    className="mt-8 grid grid-cols-4 gap-2 border-y py-5"
                  >
                    {[
                      { value: '48', label: 'Días' },
                      { value: '14', label: 'Hrs' },
                      { value: '26', label: 'Min' },
                      { value: '09', label: 'Seg' },
                    ].map((unit) => (
                      <div key={unit.label}>
                        <p className="font-editorial text-2xl text-[var(--imag-text)] tabular-nums leading-none">
                          {unit.value}
                        </p>
                        <p className="mt-1.5 text-[10px] tracking-[0.14em] uppercase text-[var(--imag-muted)]">
                          {unit.label}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Specimen Interactive Preview Actions */}
                  <div className="mt-7 flex flex-col gap-2.5">
                    <a
                      href={demoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        borderColor: 'var(--imag-accent)',
                        color: 'var(--imag-accent)',
                        borderRadius: 'var(--imag-radius)',
                      }}
                      className="w-full py-2.5 text-[11px] tracking-[0.18em] uppercase border hover:bg-[var(--imag-accent)] hover:text-[var(--imag-accent-ink)] transition-colors duration-200"
                    >
                      Explorar experiencia completa
                    </a>
                    <span className="text-[11px] text-[var(--imag-muted)] opacity-80">
                      {demoUrl.replace(/^https?:\/\//, '')}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
