import type { Home } from '@/api';
import type { Search } from '@/trip';

const has = (h: Home, word: string) => (h.amenities || []).some((a) => a.toLowerCase().includes(word.toLowerCase()));

/** Homes that match what the guest picked in Search, Dates and Filters. */
export function matches(homes: Home[], s: Search, area = s.area) {
  return homes.filter((h) => {
    if (area && !`${h.area} ${h.city || ''} ${h.name}`.toLowerCase().includes(area.toLowerCase())) return false;
    if (s.guests && h.guests && h.guests < s.guests) return false;
    if (s.min && h.price < s.min) return false;
    if (s.max && h.price > s.max) return false;
    if (s.bedrooms !== 'Any') {
      const b = h.beds || 1;
      if (s.bedrooms === '3+' ? b < 3 : b !== Number(s.bedrooms)) return false;
    }
    return s.amenities.every((a) => has(h, a === 'Wi-Fi' ? 'wi' : a === 'Workspace' ? 'work' : a));
  });
}

export const favourite = (h: Home) => (h.tag ? h.tag : Number(h.rating) >= 4.8 ? 'Guest favourite' : '');
export const ratingText = (h: Home) => (Number(h.rating) > 0 ? `★ ${h.rating}` : '★ New');
export const areas = (homes: Home[]) => [...new Set(homes.map((h) => h.area).filter(Boolean))];
