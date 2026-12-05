import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Clock,
  Loader2,
  MapPin,
  MessageCircle,
  Navigation,
  Palette,
  Phone,
  Shirt,
} from 'lucide-react';
import type { ConfiguracaoCasamento, CronogramaItem, Evento } from '../types/database';
import {
  buildWhatsappUrl,
  DEFAULT_CONFIG,
  supabase,
} from '../lib/supabase';
import { checkEventAvailability, resolveEventoAndConfig } from '../lib/eventoScope';
import { useEventTheme } from '../lib/eventThemes';
import { GuestBottomNav } from '../components/GuestBottomNav';
import { WifiCard } from '../components/WifiCard';
import { EventUnavailableScreen } from '../components/EventUnavailableScreen';

function parseTimeToMinutes(raw: string): number | null {
  const match = (raw || '').trim().match(/^(\d{1,2})[:hH](\d{2})$/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export function GuiaPage() {
  const { slug } = useParams<{ slug?: string }>();
  const [loading, setLoading] = useState(true);
  const [evento, setEvento] = useState<Evento | null>(null);
  useEventTheme(evento?.tema_cor);
  const [config, setConfig] = useState<ConfiguracaoCasamento>(DEFAULT_CONFIG);
  const [items, setItems] = useState<CronogramaItem[]>([]);
  const [nowMinutes, setNowMinutes] = useState<number>(() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  });

  const loadData = useCallback(async () => {
    try {
      const { evento: ev, config: cfg } = await resolveEventoAndConfig(slug);
      setEvento(ev);
      setConfig(cfg);

      let query = supabase
        .from('cronograma')
        .select('*')
        .order('ordem', { ascending: true })
        .order('horario', { ascending: true });
      if (ev?.id) {
        query = query.eq('evento_id', ev.id);
      }

      const res = await query;
      setItems((res.data ?? []) as CronogramaItem[]);
    } catch (err) {
      console.error('Erro ao carregar guia:', err);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadData();
    const timer = window.setInterval(() => {
      const d = new Date();
      setNowMinutes(d.getHours() * 60 + d.getMinutes());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [loadData]);

  // Calcula automaticamente qual momento está "Acontecendo agora" e "A seguir"
  const { sortedItems, activeId, nextId } = useMemo(() => {
    const withMinutes = items.map((item) => ({
      item,
      mins: parseTimeToMinutes(item.horario),
    }));

    const validMinutes = withMinutes
      .map((w) => w.mins)
      .filter((m): m is number => m !== null);
    const firstValid = validMinutes.length > 0 ? Math.min(...validMinutes) : null;
    const crossesMidnight =
      firstValid !== null &&
      firstValid >= 600 &&
      validMinutes.some((m) => m < 360);

    const normalize = (m: number) =>
      crossesMidnight && m < 360 ? m + 1440 : m;

    const ordered = [...withMinutes].sort((a, b) => {
      if (a.mins !== null && b.mins !== null) {
        return normalize(a.mins) - normalize(b.mins);
      }
      return (a.item.ordem ?? 0) - (b.item.ordem ?? 0);
    });

    const normalizedNow =
      crossesMidnight && nowMinutes < 360 ? nowMinutes + 1440 : nowMinutes;

    let currentIdx = -1;
    for (let i = 0; i < ordered.length; i += 1) {
      const m = ordered[i].mins;
      if (m !== null && normalize(m) <= normalizedNow) {
        currentIdx = i;
      }
    }

    // Se o evento ainda não começou hoje, destaca o primeiro item como "A seguir"
    let upcomingIdx = -1;
    if (currentIdx === -1 && ordered.length > 0) {
      upcomingIdx = 0;
    } else if (currentIdx >= 0 && currentIdx + 1 < ordered.length) {
      upcomingIdx = currentIdx + 1;
    }

    return {
      sortedItems: ordered.map((o) => o.item),
      activeId: currentIdx >= 0 ? ordered[currentIdx].item.id : null,
      nextId: upcomingIdx >= 0 ? ordered[upcomingIdx].item.id : null,
    };
  }, [items, nowMinutes]);

  const mapsHref =
    config.link_maps?.trim() ||
    (config.endereco_evento?.trim()
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          config.endereco_evento.trim()
        )}`
      : '');

  const wazeHref =
    config.link_waze?.trim() ||
    (config.endereco_evento?.trim()
      ? `https://waze.com/ul?q=${encodeURIComponent(
          config.endereco_evento.trim()
        )}&navigate=yes`
      : '');

  const palette = Array.isArray(config.paleta_cores) ? config.paleta_cores : [];
  const contacts = Array.isArray(config.contatos_uteis)
    ? config.contatos_uteis
    : [];

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center px-6 text-center">
        <Loader2 className="h-7 w-7 animate-spin text-olive" />
        <p className="font-editorial mt-3 text-xl italic text-warmgray">
          Carregando guia do evento...
        </p>
        <GuestBottomNav slug={evento?.slug ?? slug} modulos={evento?.modulos_ativos} />
      </div>
    );
  }

  const availability = checkEventAvailability(evento, {
    moduleKey: 'guia_cronograma',
    slugProvided: Boolean(slug),
  });
  if (!availability.allowed) {
    return <EventUnavailableScreen evento={evento} availability={availability} />;
  }

  return (
    <div className="min-h-[100dvh] pb-28">
      <div className="mx-auto max-w-2xl px-5 pt-7">
        {/* Cabeçalho */}
        <header className="text-center">
          <p className="micro-label">
            ROTEIRO &amp; INFORMAÇÕES · {config.nomes_noivos.toUpperCase()}
          </p>
          <h1 className="font-editorial mt-2 text-4xl font-medium italic text-ink sm:text-5xl">
            Guia do Convidado
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-warmgray">
            Acompanhe cada momento do nosso dia em tempo real, como chegar e o traje
            sugerido.
          </p>
        </header>

        {/* Wi-Fi da Festa */}
        <div className="mt-6">
          <WifiCard config={config} />
        </div>

        {/* Cronograma / Linha do tempo vertical */}
        <section className="mt-7 rounded-3xl border border-hairline bg-card p-6 shadow-editorial">
          <div className="flex items-center justify-between border-b border-hairline pb-3">
            <div>
              <p className="micro-label">LINHA DO TEMPO</p>
              <h2 className="font-editorial mt-0.5 text-2xl font-medium italic text-ink">
                Cronograma da Festa
              </h2>
            </div>
            <Clock className="h-5 w-5 text-olive" strokeWidth={1.7} />
          </div>

          {sortedItems.length === 0 ? (
            <p className="py-6 text-center text-sm text-warmgray">
              Os horários do grande dia serão publicados em breve.
            </p>
          ) : (
            <div className="relative mt-5 space-y-4 pl-6">
              <div className="absolute bottom-2 left-[9px] top-2 w-px bg-hairline" />

              {sortedItems.map((item) => {
                const isNow = item.id === activeId;
                const isNext = item.id === nextId;

                return (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    className={`relative rounded-2xl border p-4 transition ${
                      isNow
                        ? 'border-olive bg-olive-soft/75 shadow-sm'
                        : isNext
                          ? 'border-olive/35 bg-paper/75'
                          : 'border-hairline bg-card'
                    }`}
                  >
                    {/* Marcador na linha vertical */}
                    <span
                      className={`absolute -left-[22px] top-5 flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 ${
                        isNow
                          ? 'border-olive bg-olive ring-4 ring-olive/20'
                          : isNext
                            ? 'border-olive bg-card'
                            : 'border-hairline bg-paper'
                      }`}
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-editorial text-xl font-semibold text-olive">
                        {item.horario}
                      </span>

                      {isNow && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-olive px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-white">
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                          Acontecendo agora
                        </span>
                      )}

                      {!isNow && isNext && (
                        <span className="rounded-full border border-olive/35 bg-white px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-olive">
                          A seguir
                        </span>
                      )}
                    </div>

                    <h3 className="mt-1 text-sm font-semibold text-ink">
                      {item.titulo}
                    </h3>
                    {item.descricao && (
                      <p className="mt-1 text-xs leading-relaxed text-warmgray">
                        {item.descricao}
                      </p>
                    )}
                  </motion.div>
                );
              })}
            </div>
          )}
        </section>

        {/* Localização & GPS */}
        {(config.endereco_evento || mapsHref || wazeHref) && (
          <section className="mt-5 rounded-3xl border border-hairline bg-card p-6 shadow-editorial">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="micro-label">COMO CHEGAR</p>
                <h2 className="font-editorial mt-0.5 text-2xl font-medium italic text-ink">
                  Local da Celebração
                </h2>
              </div>
              <MapPin className="h-5 w-5 shrink-0 text-olive" strokeWidth={1.7} />
            </div>

            {config.endereco_evento && (
              <p className="mt-2.5 text-sm leading-relaxed text-ink">
                {config.endereco_evento}
              </p>
            )}

            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {mapsHref && (
                <a
                  href={mapsHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-olive px-4 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-olive-hover"
                >
                  <Navigation className="h-4 w-4" />
                  Abrir no Google Maps
                </a>
              )}

              {wazeHref && (
                <a
                  href={wazeHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-hairline bg-paper px-4 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-ink transition hover:border-olive/50 hover:bg-white"
                >
                  <Navigation className="h-4 w-4 text-olive" />
                  Abrir no Waze
                </a>
              )}
            </div>
          </section>
        )}

        {/* Dress Code & Paleta de Cores */}
        {(config.dress_code || palette.length > 0) && (
          <section className="mt-5 rounded-3xl border border-hairline bg-card p-6 shadow-editorial">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="micro-label">TRAJE SUGERIDO</p>
                <h2 className="font-editorial mt-0.5 text-2xl font-medium italic text-ink">
                  Dress Code &amp; Paleta
                </h2>
              </div>
              <Shirt className="h-5 w-5 shrink-0 text-olive" strokeWidth={1.7} />
            </div>

            {config.dress_code && (
              <p className="mt-2.5 inline-block rounded-full bg-olive-soft px-3.5 py-1 text-sm font-semibold text-olive">
                {config.dress_code}
              </p>
            )}

            {palette.length > 0 && (
              <div className="mt-4">
                <p className="flex items-center gap-1.5 text-xs text-warmgray">
                  <Palette className="h-3.5 w-3.5 text-olive" />
                  Paleta inspiradora do casamento:
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-3">
                  {palette.map((hex, idx) => (
                    <div key={`${hex}-${idx}`} className="flex flex-col items-center gap-1">
                      <span
                        style={{ backgroundColor: hex }}
                        className="h-10 w-10 rounded-full border border-hairline shadow-sm"
                        title={hex}
                      />
                      <span className="font-mono text-[10px] uppercase text-warmgray">
                        {hex}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Contatos Úteis */}
        {contacts.length > 0 && (
          <section className="mt-5 rounded-3xl border border-hairline bg-card p-6 shadow-editorial">
            <p className="micro-label">APOIO NO DIA</p>
            <h2 className="font-editorial mt-0.5 text-2xl font-medium italic text-ink">
              Contatos Úteis
            </h2>

            <ul className="mt-4 divide-y divide-hairline">
              {contacts.map((contact, idx) => {
                const waUrl = buildWhatsappUrl(contact.telefone);
                return (
                  <li
                    key={`${contact.nome}-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-ink">
                        {contact.nome}
                      </p>
                      {contact.funcao && (
                        <p className="text-xs text-warmgray">{contact.funcao}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <a
                        href={`tel:${contact.telefone.replace(/\s+/g, '')}`}
                        className="inline-flex items-center gap-1 rounded-xl border border-hairline bg-paper px-3 py-1.5 text-xs font-medium text-ink transition hover:border-olive/50"
                      >
                        <Phone className="h-3.5 w-3.5 text-olive" />
                        Ligar
                      </a>
                      {waUrl && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-xl bg-olive-soft px-3 py-1.5 text-xs font-semibold text-olive transition hover:bg-olive hover:text-white"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          WhatsApp
                        </a>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>

      <GuestBottomNav slug={evento?.slug ?? slug} modulos={evento?.modulos_ativos} />
    </div>
  );
}
