import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { SectionVisibility } from '../types/site';
import { buildWhatsAppUrl } from '../utils/studio';

interface NavbarProps {
  studioName: string;
  whatsappNumber: string;
  whatsappMessage: string;
  sections: SectionVisibility;
  isEditorMode: boolean;
  isLightTheme: boolean;
  isSplitHero: boolean;
}

export function Navbar({
  studioName,
  whatsappNumber,
  whatsappMessage,
  sections,
  isEditorMode,
  isLightTheme,
  isSplitHero,
}: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const whatsappUrl = buildWhatsAppUrl(whatsappNumber, whatsappMessage);

  const navLinks = [
    sections.portfolio ? { label: 'Portafolio', href: '#portafolio' } : null,
    sections.services ? { label: 'Servicios', href: '#servicios' } : null,
    sections.invitations ? { label: 'Invitaciones Digitales', href: '#invitaciones' } : null,
    { label: 'Contacto', href: '#contacto' },
  ].filter((item): item is { label: string; href: string } => item !== null);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 28);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const positionClass = isEditorMode ? 'sticky top-0 z-30' : 'fixed top-0 inset-x-0 z-40';
  const solidSurface = isEditorMode || isSplitHero || scrolled || mobileMenuOpen;

  return (
    <header
      style={{
        backgroundColor: solidSurface
          ? 'color-mix(in srgb, var(--imag-bg) 92%, transparent)'
          : isLightTheme
            ? 'rgba(10, 10, 10, 0.35)'
            : 'transparent',
        borderColor: solidSurface ? 'var(--imag-border)' : 'transparent',
      }}
      className={`${positionClass} backdrop-blur-md border-b transition-colors duration-300`}
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 h-16 md:h-20 flex items-center justify-between gap-8">
        <a
          href="#inicio"
          onClick={() => setMobileMenuOpen(false)}
          style={{ color: solidSurface ? 'var(--imag-text)' : '#F5F5F0' }}
          className="font-editorial text-2xl md:text-[1.75rem] font-medium tracking-[0.26em] hover:opacity-80 transition-opacity duration-200 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--imag-accent)]"
        >
          {studioName}
        </a>

        <nav
          aria-label="Navegación principal"
          className="hidden md:flex items-center gap-7 lg:gap-9"
        >
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              style={{ color: solidSurface ? 'var(--imag-text)' : '#F5F5F0' }}
              className="relative py-1 text-[13px] tracking-[0.06em] opacity-80 hover:opacity-100 transition-opacity duration-200 whitespace-nowrap shrink-0 after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-px after:w-0 after:bg-[var(--imag-accent)] hover:after:w-full after:transition-all after:duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--imag-accent)]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              borderColor: 'var(--imag-accent)',
              color: solidSurface ? 'var(--imag-text)' : '#F5F5F0',
              borderRadius: 'var(--imag-radius)',
            }}
            className="hidden md:inline-flex items-center justify-center px-5 py-2.5 text-xs font-medium tracking-[0.12em] uppercase border hover:bg-[var(--imag-accent)] hover:text-[var(--imag-accent-ink)] transition-colors duration-200 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--imag-accent)]"
          >
            Cotizar fecha
          </a>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation-menu"
            aria-label={mobileMenuOpen ? 'Cerrar menú de navegación' : 'Abrir menú de navegación'}
            style={{ color: solidSurface ? 'var(--imag-text)' : '#F5F5F0' }}
            className="md:hidden inline-flex items-center justify-center h-11 w-11 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--imag-accent)]"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5 stroke-[1.5]" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5 stroke-[1.5]" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          id="mobile-navigation-menu"
          aria-label="Navegación móvil"
          style={{
            backgroundColor: 'var(--imag-bg)',
            borderColor: 'var(--imag-border)',
          }}
          className="md:hidden border-t px-6 py-7"
        >
          <div className="flex flex-col space-y-1">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                style={{ color: 'var(--imag-text)', borderColor: 'var(--imag-border)' }}
                className="py-3.5 text-lg font-editorial tracking-wide border-b transition-colors"
              >
                {link.label}
              </a>
            ))}
            <div className="pt-5">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileMenuOpen(false)}
                style={{
                  backgroundColor: 'var(--imag-accent)',
                  color: 'var(--imag-accent-ink)',
                  borderRadius: 'var(--imag-radius)',
                }}
                className="w-full inline-flex items-center justify-center px-6 py-3.5 text-xs font-medium tracking-[0.14em] uppercase transition-opacity hover:opacity-90"
              >
                Cotizar fecha
              </a>
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
