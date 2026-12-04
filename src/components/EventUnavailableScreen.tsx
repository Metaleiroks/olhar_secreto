import { Link } from 'react-router-dom';
import { CalendarClock, Images, Lock } from 'lucide-react';
import type { Evento } from '../types/database';
import { buildEventUrl, type EventAvailabilityResult } from '../lib/eventoScope';

interface EventUnavailableScreenProps {
  evento: Evento | null;
  availability: EventAvailabilityResult;
}

export function EventUnavailableScreen({
  evento,
  availability,
}: EventUnavailableScreenProps) {
  const canVisitAlbum =
    evento &&
    evento.modulos_ativos.missoes_album &&
    availability.reason === 'ended' &&
    (evento.album_vitalicio ||
      !evento.album_expira_em ||
      new Date(evento.album_expira_em).getTime() > Date.now());

  return (
    <div className="flex min-h-[100dvh] items-center justify-center px-5 py-10">
      <div className="w-full max-w-md rounded-3xl border border-hairline bg-card p-8 text-center shadow-editorial">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-olive-soft text-olive">
          {availability.reason === 'not_started' || availability.reason === 'ended' ? (
            <CalendarClock className="h-5 w-5" />
          ) : (
            <Lock className="h-5 w-5" />
          )}
        </div>

        <p className="micro-label">
          {evento ? evento.nomes_noivos.toUpperCase() : 'PORTAL DO EVENTO'}
        </p>

        <h1 className="font-editorial mt-2 text-3xl font-medium italic text-ink">
          {availability.title || 'Indisponível no momento'}
        </h1>

        <p className="mt-2.5 text-sm leading-relaxed text-warmgray">
          {availability.message}
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          {canVisitAlbum && (
            <Link
              to={buildEventUrl(evento.slug, '/album')}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-olive px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-olive-hover"
            >
              <Images className="h-4 w-4" />
              Acessar Álbum de Recordações
            </Link>
          )}

          {evento && availability.reason !== 'not_found' ? (
            <Link
              to={buildEventUrl(evento.slug, '')}
              className="inline-flex w-full items-center justify-center rounded-2xl border border-hairline bg-paper px-5 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-ink transition hover:border-olive/40"
            >
              Página do Evento
            </Link>
          ) : (
            <Link
              to="/"
              className="inline-flex w-full items-center justify-center rounded-2xl border border-hairline bg-paper px-5 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-ink transition hover:border-olive/40"
            >
              Voltar ao início
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
