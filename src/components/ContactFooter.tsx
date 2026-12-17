import { ArrowUpRight, Facebook, Instagram, Mail, MapPin } from 'lucide-react';
import { buildWhatsAppUrl } from '../utils/studio';
import { ScrollReveal } from './ScrollReveal';
import { EditableText } from './editor/EditableText';

interface ContactFooterProps {
  studioName: string;
  location: string;
  email: string;
  whatsappNumber: string;
  whatsappMessage: string;
  instagramUrl: string;
  facebookUrl: string;
  kicker: string;
  heading: string;
  description: string;
  ctaLabel: string;
  isEditing: boolean;
  onUpdateContact: (
    patch: Partial<{ kicker: string; heading: string; description: string; ctaLabel: string }>
  ) => void;
}

export function ContactFooter({
  studioName,
  location,
  email,
  whatsappNumber,
  whatsappMessage,
  instagramUrl,
  facebookUrl,
  kicker,
  heading,
  description,
  ctaLabel,
  isEditing,
  onUpdateContact,
}: ContactFooterProps) {
  const whatsappUrl = buildWhatsAppUrl(whatsappNumber, whatsappMessage);

  return (
    <footer
      id="contacto"
      style={{
        backgroundColor: 'var(--imag-bg)',
        borderColor: 'var(--imag-border)',
      }}
      className="border-t"
    >
      {/* Final Editorial CTA */}
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-24 md:py-32">
        <ScrollReveal className="max-w-3xl mx-auto text-center">
          <EditableText
            as="p"
            value={kicker}
            isEditing={isEditing}
            label="etiqueta de contacto"
            onChange={(val) => onUpdateContact({ kicker: val })}
            className="text-xs tracking-[0.24em] uppercase text-[var(--imag-accent)] mb-4"
          />

          <EditableText
            as="h2"
            value={heading}
            isEditing={isEditing}
            label="título de contacto"
            multiline
            onChange={(val) => onUpdateContact({ heading: val })}
            className="imag-display-heading text-[var(--imag-section-title-size)] text-[var(--imag-text)] leading-[1.1] [text-wrap:balance]"
          />

          <EditableText
            as="p"
            value={description}
            isEditing={isEditing}
            label="descripción de contacto"
            multiline
            onChange={(val) => onUpdateContact({ description: val })}
            className="mt-5 text-sm sm:text-[15px] text-[var(--imag-muted)] max-w-xl mx-auto leading-relaxed"
          />

          <div className="mt-10 flex flex-col items-center gap-6">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                backgroundColor: 'var(--imag-accent)',
                color: 'var(--imag-accent-ink)',
                borderRadius: 'var(--imag-radius)',
              }}
              className="inline-flex items-center justify-center gap-3 px-9 py-4 text-xs sm:text-[13px] font-medium tracking-[0.14em] uppercase hover:opacity-90 transition-opacity duration-200 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--imag-accent)]"
            >
              <span>{ctaLabel}</span>
              <ArrowUpRight className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
            </a>

            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs sm:text-[13px] text-[var(--imag-muted)]">
              <a
                href={`mailto:${email}`}
                className="inline-flex items-center gap-2 hover:text-[var(--imag-text)] transition-colors duration-200"
              >
                <Mail className="h-3.5 w-3.5 text-[var(--imag-accent)] stroke-[1.5]" aria-hidden="true" />
                <span>{email}</span>
              </a>
              <span aria-hidden="true" className="hidden sm:inline opacity-35">
                |
              </span>
              <span className="inline-flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 text-[var(--imag-accent)] stroke-[1.5]" aria-hidden="true" />
                <span>{location}</span>
              </span>
            </div>
          </div>
        </ScrollReveal>
      </div>

      {/* Minimalist Bottom Bar */}
      <div style={{ borderColor: 'var(--imag-border)' }} className="border-t">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-8 pb-20 sm:pb-8">
          <div className="sm:pr-40 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-5 text-center sm:text-left">
              <a
                href="#inicio"
                className="font-editorial text-xl tracking-[0.26em] text-[var(--imag-text)] hover:text-[var(--imag-accent)] transition-colors"
              >
                {studioName}
              </a>
              <span aria-hidden="true" className="hidden sm:inline opacity-35">
                ·
              </span>
              <p className="text-xs text-[var(--imag-muted)]">
                © 2026 {studioName}. Todos los derechos reservados.
              </p>
            </div>

            <div className="flex items-center gap-6">
              <a
                href={instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Visitar Instagram de ${studioName}`}
                className="inline-flex items-center gap-2 text-xs tracking-[0.12em] uppercase text-[var(--imag-muted)] hover:text-[var(--imag-accent)] transition-colors duration-200 whitespace-nowrap"
              >
                <Instagram className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                <span>Instagram</span>
              </a>

              <a
                href={facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Visitar Facebook de ${studioName}`}
                className="inline-flex items-center gap-2 text-xs tracking-[0.12em] uppercase text-[var(--imag-muted)] hover:text-[var(--imag-accent)] transition-colors duration-200 whitespace-nowrap"
              >
                <Facebook className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                <span>Facebook</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
