import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Download, Loader2, Lock, Play } from 'lucide-react';
import type { ConfiguracaoCasamento, Envio, Evento } from '../types/database';
import { DEFAULT_CONFIG, supabase } from '../lib/supabase';
import {
  buildEventUrl,
  checkEventAvailability,
  resolveEventoAndConfig,
} from '../lib/eventoScope';
import { useEventTheme } from '../lib/eventThemes';
import { downloadEnviosAsZip } from '../lib/zipDownload';
import { StoriesViewer } from '../components/StoriesViewer';
import { GuestBottomNav } from '../components/GuestBottomNav';
import { EventUnavailableScreen } from '../components/EventUnavailableScreen';

type AlbumFilterTab = 'tudo' | 'por_missao' | 'recentes';

export function AlbumPage() {
  const { slug } = useParams<{ slug?: string }>();
  const [loading, setLoading] = useState(true);
  const [evento, setEvento] = useState<Evento | null>(null);
  useEventTheme(evento?.tema_cor);
  const [config, setConfig] = useState<ConfiguracaoCasamento>(DEFAULT_CONFIG);
  const [envios, setEnvios] = useState<Envio[]>([]);
  const [activeTab, setActiveTab] = useState<AlbumFilterTab>('tudo');
  const [selectedMissionTitle, setSelectedMissionTitle] = useState<string>('todas');
  const [storyIndex, setStoryIndex] = useState<number | null>(null);
  const [zipProgress, setZipProgress] = useState<{ done: number; total: number } | null>(
    null
  );

  const loadAlbum = useCallback(async () => {
    try {
      const { evento: ev, config: cfg } = await resolveEventoAndConfig(slug);
      setEvento(ev);
      setConfig(cfg);

      let query = supabase
        .from('envios')
        .select('*')
        .order('criado_em', { ascending: false });
      if (ev?.id) {
        query = query.eq('evento_id', ev.id);
      }

      const enviosRes = await query;
      setEnvios((enviosRes.data ?? []) as Envio[]);
    } catch (err) {
      console.error('Erro ao carregar álbum:', err);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadAlbum();
    function handleVisibility() {
      if (document.visibilityState === 'visible') {
        loadAlbum();
      }
    }
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [loadAlbum]);

  const missionTitles = useMemo(() => {
    const titles = new Set<string>();
    for (const e of envios) {
      if (e.titulo_missao) titles.add(e.titulo_missao);
    }
    return Array.from(titles).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [envios]);

  const filteredEnvios = useMemo(() => {
    const sorted = [...envios].sort((a, b) =>
      b.criado_em.localeCompare(a.criado_em)
    );

    if (activeTab === 'por_missao') {
      if (selectedMissionTitle !== 'todas') {
        return sorted.filter((e) => e.titulo_missao === selectedMissionTitle);
      }
      return [...sorted].sort((a, b) =>
        a.titulo_missao.localeCompare(b.titulo_missao, 'pt-BR')
      );
    }

    if (activeTab === 'recentes') {
      return sorted;
    }

    // "Tudo": ordem cronológica do dia ou mais recentes primeiro
    return sorted;
  }, [envios, activeTab, selectedMissionTitle]);

  async function handleDownloadAllZip() {
    if (filteredEnvios.length === 0 || zipProgress) return;
    setZipProgress({ done: 0, total: filteredEnvios.length });
    try {
      await downloadEnviosAsZip(
        filteredEnvios,
        'nosso-album-casamento.zip',
        (done, total) => setZipProgress({ done, total })
      );
    } finally {
      setZipProgress(null);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center px-6 text-center">
        <Loader2 className="h-7 w-7 animate-spin text-olive" />
        <p className="font-editorial mt-3 text-xl italic text-warmgray">
          Revelando as lembranças...
        </p>
      </div>
    );
  }

  const availability = checkEventAvailability(evento, {
    isAlbum: true,
    moduleKey: 'missoes_album',
    slugProvided: Boolean(slug),
  });
  if (!availability.allowed) {
    return <EventUnavailableScreen evento={evento} availability={availability} />;
  }

  const eventSlug = evento?.slug ?? slug;
  const homeUrl = buildEventUrl(eventSlug, '');

  if (!config.permitir_album_convidados) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center px-5 py-10">
        <div className="w-full max-w-sm rounded-3xl border border-hairline bg-card p-8 text-center shadow-editorial">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-paper text-olive">
            <Lock className="h-5 w-5" />
          </div>
          <p className="micro-label">ÁLBUM PRIVADO</p>
          <h1 className="font-editorial mt-2 text-3xl font-medium italic text-ink">
            Surpresa guardada
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-warmgray">
            Os noivos optaram por liberar o álbum coletivo apenas após a celebração.
            Continue capturando suas missões!
          </p>
          <Link
            to={homeUrl}
            className="mt-6 inline-flex w-full items-center justify-center rounded-2xl bg-olive px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-olive-hover"
          >
            Voltar ao início
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] pb-28">
      <StoriesViewer
        items={filteredEnvios}
        initialIndex={storyIndex}
        onClose={() => setStoryIndex(null)}
      />

      <div className="mx-auto max-w-5xl px-4 pt-6 sm:px-6 sm:pt-10">
        {/* Topo de navegação */}
        <div className="flex items-center justify-between">
          <Link
            to={homeUrl}
            className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-card px-3.5 py-1.5 text-xs font-medium text-warmgray transition hover:border-olive/40 hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Início
          </Link>
          <span className="micro-label hidden sm:inline">
            {config.nomes_noivos}
          </span>
        </div>

        {/* Cabeçalho editorial */}
        <header className="mt-6 text-center">
          <h1 className="font-editorial text-4xl font-medium text-ink sm:text-5xl">
            Nosso <span className="italic">Álbum</span>
          </h1>
          <p className="font-editorial mt-1.5 text-lg italic text-warmgray">
            {envios.length}{' '}
            {envios.length === 1
              ? 'lembrança dos nossos convidados'
              : 'lembranças dos nossos convidados'}
          </p>

          {/* Botão ↓ Baixar tudo ([X]) */}
          <div className="mt-5 flex justify-center">
            <button
              type="button"
              disabled={filteredEnvios.length === 0 || Boolean(zipProgress)}
              onClick={handleDownloadAllZip}
              className="inline-flex items-center gap-2 rounded-full border border-hairline bg-card px-5 py-2.5 text-xs font-medium text-ink shadow-editorial transition hover:border-olive/50 hover:text-olive disabled:cursor-not-allowed disabled:opacity-50"
            >
              {zipProgress ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-olive" />
                  Preparando ZIP ({zipProgress.done}/{zipProgress.total})...
                </>
              ) : (
                <>
                  <Download className="h-3.5 w-3.5 text-olive" />
                  ↓ Baixar tudo ({filteredEnvios.length})
                </>
              )}
            </button>
          </div>

          {/* Filtros */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            {(
              [
                { id: 'tudo', label: 'Tudo' },
                { id: 'por_missao', label: 'Por Missão' },
                { id: 'recentes', label: 'Mais Recentes' },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    if (tab.id !== 'por_missao') setSelectedMissionTitle('todas');
                  }}
                  className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'bg-olive text-white shadow-sm'
                      : 'border border-hairline bg-card text-warmgray hover:border-olive/40 hover:text-ink'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Sub-filtro por missão */}
          {activeTab === 'por_missao' && missionTitles.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedMissionTitle('todas')}
                className={`rounded-full px-3 py-1 text-[11px] transition ${
                  selectedMissionTitle === 'todas'
                    ? 'bg-ink text-white'
                    : 'border border-hairline bg-card text-warmgray hover:text-ink'
                }`}
              >
                Todas as missões
              </button>
              {missionTitles.map((title) => (
                <button
                  key={title}
                  type="button"
                  onClick={() => setSelectedMissionTitle(title)}
                  className={`rounded-full px-3 py-1 text-[11px] transition ${
                    selectedMissionTitle === title
                      ? 'bg-ink text-white'
                      : 'border border-hairline bg-card text-warmgray hover:text-ink'
                  }`}
                >
                  {title}
                </button>
              ))}
            </div>
          )}
        </header>

        {/* Grade estilo Polaroid (2 cols mobile, 4 cols desktop) */}
        {filteredEnvios.length === 0 ? (
          <div className="mx-auto mt-12 max-w-sm rounded-3xl border border-hairline bg-card p-8 text-center shadow-editorial">
            <p className="font-editorial text-2xl italic text-ink">
              Nenhuma lembrança ainda
            </p>
            <p className="mt-2 text-sm text-warmgray">
              Assim que os agentes secretos capturarem as primeiras cenas, elas
              aparecerão aqui em tempo real.
            </p>
          </div>
        ) : (
          <section className="mt-8 grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-4">
            {filteredEnvios.map((item, idx) => (
              <motion.button
                key={String(item.id)}
                type="button"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: Math.min(idx * 0.025, 0.25) }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setStoryIndex(idx)}
                className="group flex flex-col overflow-hidden rounded-lg border border-hairline bg-card p-2 pb-3 text-left shadow-editorial transition hover:-translate-y-0.5 hover:shadow-editorial-lg sm:p-2.5 sm:pb-3.5"
              >
                <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[4px] bg-paper">
                  {item.tipo_midia === 'video' ? (
                    <>
                      <video
                        src={item.url_midia}
                        muted
                        playsInline
                        preload="metadata"
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm">
                        <Play className="h-3.5 w-3.5 fill-white" />
                      </span>
                    </>
                  ) : (
                    <img
                      src={item.url_midia}
                      alt={item.titulo_missao}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                    />
                  )}
                </div>

                <div className="mt-2.5 px-0.5">
                  <p className="font-editorial line-clamp-2 text-[15px] italic leading-snug text-ink sm:text-base">
                    {item.titulo_missao}
                  </p>
                  <p className="mt-1 truncate text-[10px] uppercase tracking-[0.14em] text-warmgray">
                    {item.nome_convidado}
                  </p>
                </div>
              </motion.button>
            ))}
          </section>
        )}
      </div>
      <GuestBottomNav slug={eventSlug} modulos={evento?.modulos_ativos} />
    </div>
  );
}
