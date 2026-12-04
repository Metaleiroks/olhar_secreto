import { useEffect } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  Camera,
  Clock,
  Gift,
  HeartHandshake,
  Music,
  UtensilsCrossed,
} from 'lucide-react';
import type { ModulosAtivos } from '../types/database';
import {
  buildEventUrl,
  DEFAULT_MODULOS_ATIVOS,
  LAST_EVENT_SLUG_KEY,
} from '../lib/eventoScope';

export const LAST_CARD_CODE_KEY = 'missao_casamento_ultimo_codigo';

interface GuestBottomNavProps {
  slug?: string | null;
  modulos?: Partial<ModulosAtivos> | null;
}

export function GuestBottomNav({ slug, modulos }: GuestBottomNavProps) {
  const location = useLocation();
  const params = useParams<{ slug?: string }>();

  const storedSlug =
    typeof window !== 'undefined'
      ? localStorage.getItem(LAST_EVENT_SLUG_KEY)?.trim()
      : '';
  const effectiveSlug = (slug || params.slug || storedSlug || '').trim() || undefined;

  useEffect(() => {
    if (effectiveSlug && typeof window !== 'undefined') {
      localStorage.setItem(LAST_EVENT_SLUG_KEY, effectiveSlug);
    }
  }, [effectiveSlug]);

  const lastCode =
    typeof window !== 'undefined'
      ? localStorage.getItem(LAST_CARD_CODE_KEY)?.trim()
      : '';

  const flags = {
    ...DEFAULT_MODULOS_ATIVOS,
    ...(modulos || {}),
  };

  const missionsPath = lastCode
    ? buildEventUrl(effectiveSlug, `/m/${lastCode}`)
    : buildEventUrl(effectiveSlug, '');

  const candidateItems = [
    {
      enabled: flags.missoes_album,
      label: 'Missões',
      to: missionsPath,
      icon: Camera,
      isActive:
        location.pathname === '/' ||
        location.pathname === `/e/${effectiveSlug}` ||
        location.pathname.includes('/m/'),
    },
    {
      enabled: flags.cardapio,
      label: 'Cardápio',
      to: buildEventUrl(effectiveSlug, '/cardapio'),
      icon: UtensilsCrossed,
      isActive: location.pathname.endsWith('/cardapio'),
    },
    {
      enabled: flags.guia_cronograma,
      label: 'Guia',
      to: buildEventUrl(effectiveSlug, '/guia'),
      icon: Clock,
      isActive: location.pathname.endsWith('/guia'),
    },
    {
      enabled: flags.gravata_pix,
      label: 'Gravata',
      to: buildEventUrl(effectiveSlug, '/gravata'),
      icon: Gift,
      isActive: location.pathname.endsWith('/gravata'),
    },
    {
      enabled: flags.dj,
      label: 'DJ',
      to: buildEventUrl(effectiveSlug, '/musica'),
      icon: Music,
      isActive: location.pathname.endsWith('/musica'),
    },
    {
      enabled: flags.quiz_cofre,
      label: 'Recados',
      to: buildEventUrl(effectiveSlug, '/recados'),
      icon: HeartHandshake,
      isActive: location.pathname.endsWith('/recados'),
    },
  ];

  const items = candidateItems.filter((item) => item.enabled);
  if (items.length === 0) return null;

  return (
    <nav
      aria-label="Navegação do convidado"
      className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-card/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
    >
      <div
        className="mx-auto grid max-w-lg"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              to={item.to}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-2.5 text-center transition ${
                item.isActive
                  ? 'text-olive'
                  : 'text-warmgray hover:text-ink'
              }`}
            >
              {item.isActive && (
                <span className="absolute top-0 h-[2px] w-7 rounded-b-full bg-olive" />
              )}
              <Icon
                className="h-[18px] w-[18px]"
                strokeWidth={item.isActive ? 2.2 : 1.75}
              />
              <span
                className={`text-[10px] tracking-tight ${
                  item.isActive ? 'font-semibold' : 'font-medium'
                }`}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
