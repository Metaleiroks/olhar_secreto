import { Link, useLocation } from 'react-router-dom';
import {
  Camera,
  Clock,
  Gift,
  HeartHandshake,
  Music,
  UtensilsCrossed,
} from 'lucide-react';

export const LAST_CARD_CODE_KEY = 'missao_casamento_ultimo_codigo';

export function GuestBottomNav() {
  const location = useLocation();
  const lastCode =
    typeof window !== 'undefined'
      ? localStorage.getItem(LAST_CARD_CODE_KEY)?.trim()
      : '';

  const missionsPath = lastCode ? `/m/${lastCode}` : '/';

  const items = [
    {
      label: 'Missões',
      to: missionsPath,
      icon: Camera,
      isActive:
        location.pathname === '/' || location.pathname.startsWith('/m/'),
    },
    {
      label: 'Cardápio',
      to: '/cardapio',
      icon: UtensilsCrossed,
      isActive: location.pathname === '/cardapio',
    },
    {
      label: 'Guia',
      to: '/guia',
      icon: Clock,
      isActive: location.pathname === '/guia',
    },
    {
      label: 'Gravata',
      to: '/gravata',
      icon: Gift,
      isActive: location.pathname === '/gravata',
    },
    {
      label: 'DJ',
      to: '/musica',
      icon: Music,
      isActive: location.pathname === '/musica',
    },
    {
      label: 'Recados',
      to: '/recados',
      icon: HeartHandshake,
      isActive: location.pathname === '/recados',
    },
  ];

  return (
    <nav
      aria-label="Navegação do convidado"
      className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-card/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto grid max-w-lg grid-cols-6">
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
