import { useEffect } from 'react';
import type { TemaCorKey } from '../types/database';

export interface EventThemePreset {
  id: TemaCorKey;
  label: string;
  primary: string;
  hover: string;
  bg: string;
  badge: string;
  hairline: string;
  rgbPrimary: string;
  rgbHover: string;
  rgbBg: string;
  rgbBadge: string;
  rgbHairline: string;
}

export const EVENT_THEME_PRESETS: Record<TemaCorKey, EventThemePreset> = {
  rosa: {
    id: 'rosa',
    label: 'Rosa Editorial',
    primary: '#B86B77',
    hover: '#9E5561',
    bg: '#FDF9FA',
    badge: '#F7E8EB',
    hairline: '#F0E4E8',
    rgbPrimary: '184 107 119',
    rgbHover: '158 85 97',
    rgbBg: '253 249 250',
    rgbBadge: '247 232 235',
    rgbHairline: '240 228 232',
  },
  oliva: {
    id: 'oliva',
    label: 'Verde Oliva',
    primary: '#5D6B42',
    hover: '#4A5634',
    bg: '#F7F5F0',
    badge: '#EBF0E4',
    hairline: '#E6E2D8',
    rgbPrimary: '93 107 66',
    rgbHover: '74 86 52',
    rgbBg: '247 245 240',
    rgbBadge: '235 240 228',
    rgbHairline: '230 226 216',
  },
  azul: {
    id: 'azul',
    label: 'Azul Serenity',
    primary: '#5B7C99',
    hover: '#46637D',
    bg: '#F6F9FC',
    badge: '#E8F0F7',
    hairline: '#DCE6F0',
    rgbPrimary: '91 124 153',
    rgbHover: '70 99 125',
    rgbBg: '246 249 252',
    rgbBadge: '232 240 247',
    rgbHairline: '220 230 240',
  },
  terracota: {
    id: 'terracota',
    label: 'Terracota Boho',
    primary: '#B5634A',
    hover: '#964E38',
    bg: '#FCF8F5',
    badge: '#F6EAE4',
    hairline: '#EDE0D8',
    rgbPrimary: '181 99 74',
    rgbHover: '150 78 56',
    rgbBg: '252 248 245',
    rgbBadge: '246 234 228',
    rgbHairline: '237 224 216',
  },
  dourado: {
    id: 'dourado',
    label: 'Champagne & Dourado',
    primary: '#A88B4A',
    hover: '#8C7239',
    bg: '#FAF8F2',
    badge: '#F3EFE2',
    hairline: '#EAE4D2',
    rgbPrimary: '168 139 74',
    rgbHover: '140 114 57',
    rgbBg: '250 248 242',
    rgbBadge: '243 239 226',
    rgbHairline: '234 228 210',
  },
  marsala: {
    id: 'marsala',
    label: 'Marsala Clássico',
    primary: '#7A2E3A',
    hover: '#61222C',
    bg: '#FBF7F8',
    badge: '#F3E4E7',
    hairline: '#EAD8DC',
    rgbPrimary: '122 46 58',
    rgbHover: '97 34 44',
    rgbBg: '251 247 248',
    rgbBadge: '243 228 231',
    rgbHairline: '234 216 220',
  },
};

export const EVENT_THEME_LIST: EventThemePreset[] = Object.values(EVENT_THEME_PRESETS);

export function resolveEventThemeKey(raw?: string | null): TemaCorKey {
  const clean = (raw || 'rosa').toLowerCase().trim();
  if (clean in EVENT_THEME_PRESETS) {
    return clean as TemaCorKey;
  }
  return 'rosa';
}

export function applyEventTheme(temaCor?: string | null): EventThemePreset {
  const key = resolveEventThemeKey(temaCor);
  const theme = EVENT_THEME_PRESETS[key];
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.style.setProperty('--color-primary', theme.primary);
    root.style.setProperty('--color-primary-hover', theme.hover);
    root.style.setProperty('--color-bg', theme.bg);
    root.style.setProperty('--color-badge', theme.badge);
    root.style.setProperty('--color-hairline', theme.hairline);
    root.style.setProperty('--rgb-primary', theme.rgbPrimary);
    root.style.setProperty('--rgb-primary-hover', theme.rgbHover);
    root.style.setProperty('--rgb-bg', theme.rgbBg);
    root.style.setProperty('--rgb-badge', theme.rgbBadge);
    root.style.setProperty('--rgb-hairline', theme.rgbHairline);
  }
  return theme;
}

export function useEventTheme(temaCor?: string | null): EventThemePreset {
  const key = resolveEventThemeKey(temaCor);
  useEffect(() => {
    applyEventTheme(key);
  }, [key]);
  return EVENT_THEME_PRESETS[key];
}
