import type { PortfolioFilter, PortfolioPhoto } from '../types/site';

export const PORTFOLIO_FILTERS: readonly PortfolioFilter[] = [
  'Todo',
  'Bodas',
  'XV Años',
  'Editorial',
] as const;

/**
 * Builds a properly formatted wa.me link with sanitized digits and URI-encoded text.
 */
export function buildWhatsAppUrl(phoneNumber: string, message: string): string {
  const sanitizedPhone = phoneNumber.replace(/\D/g, '');
  const trimmedMessage = message.trim();
  if (!trimmedMessage) {
    return `https://wa.me/${sanitizedPhone}`;
  }
  return `https://wa.me/${sanitizedPhone}?text=${encodeURIComponent(trimmedMessage)}`;
}

/**
 * Filters portfolio items by active category while preserving original order.
 */
export function filterPortfolioItems(
  items: readonly PortfolioPhoto[],
  filter: PortfolioFilter
): PortfolioPhoto[] {
  if (filter === 'Todo') {
    return [...items];
  }
  return items.filter((item) => item.category === filter);
}

/**
 * Computes the next wrap-around index for fullscreen lightbox navigation.
 */
export function getNextLightboxIndex(currentIndex: number, total: number): number {
  if (total <= 0) return -1;
  return (currentIndex + 1) % total;
}

/**
 * Computes the previous wrap-around index for fullscreen lightbox navigation.
 */
export function getPrevLightboxIndex(currentIndex: number, total: number): number {
  if (total <= 0) return -1;
  return (currentIndex - 1 + total) % total;
}

/**
 * Formats zero-padded editorial counters like "01 / 09".
 */
export function formatEditorialCounter(index: number, total: number): string {
  if (total <= 0 || index < 0) return '00 / 00';
  const current = String(index + 1).padStart(2, '0');
  const max = String(total).padStart(2, '0');
  return `${current} / ${max}`;
}
