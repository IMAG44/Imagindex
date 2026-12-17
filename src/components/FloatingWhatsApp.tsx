import { MessageCircle } from 'lucide-react';
import { buildWhatsAppUrl } from '../utils/studio';

interface FloatingWhatsAppProps {
  whatsappNumber: string;
  whatsappMessage: string;
  isEditorMode?: boolean;
}

export function FloatingWhatsApp({
  whatsappNumber,
  whatsappMessage,
  isEditorMode = false,
}: FloatingWhatsAppProps) {
  const whatsappUrl = buildWhatsAppUrl(whatsappNumber, whatsappMessage);

  return (
    <a
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Enviar mensaje por WhatsApp a IMAG"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--imag-surface) 95%, transparent)',
        borderColor: 'var(--imag-accent)',
        color: 'var(--imag-text)',
        borderRadius: 'var(--imag-radius)',
      }}
      className={`${
        isEditorMode ? 'fixed bottom-5 right-5 lg:right-[340px]' : 'fixed bottom-5 right-5'
      } z-30 inline-flex items-center justify-center gap-2.5 h-11 w-11 sm:w-auto sm:px-5 backdrop-blur-md border hover:bg-[var(--imag-accent)] hover:text-[var(--imag-accent-ink)] shadow-lg shadow-black/30 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--imag-accent)]`}
    >
      <MessageCircle className="h-4 w-4 stroke-[1.75] shrink-0" aria-hidden="true" />
      <span className="hidden sm:inline text-xs font-medium tracking-[0.12em] uppercase whitespace-nowrap">
        WhatsApp
      </span>
    </a>
  );
}
