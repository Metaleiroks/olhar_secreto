import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Award,
  Camera,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Sparkles,
} from 'lucide-react';
import type {
  Cartao,
  ConfiguracaoCasamento,
  Envio,
  Evento,
  QuizResposta,
} from '../types/database';
import { DEFAULT_CONFIG, supabase } from '../lib/supabase';
import { buildEventUrl, resolveEventoAndConfig } from '../lib/eventoScope';
import { useEventTheme } from '../lib/eventThemes';
import { computeLiveRanking, formatRelativeTimePt } from '../lib/ranking';
import { QrCodeImage } from '../components/QrCodeImage';

const POLL_INTERVAL_MS = 15_000;
const SLIDE_DURATION_MS = 7_000;

export function TelaoPage() {
  const { slug } = useParams<{ slug?: string }>();
  const [evento, setEvento] = useState<Evento | null>(null);
  useEventTheme(evento?.tema_cor);
  const [config, setConfig] = useState<ConfiguracaoCasamento>(DEFAULT_CONFIG);
  const [envios, setEnvios] = useState<Envio[]>([]);
  const [cartoes, setCartoes] = useState<Cartao[]>([]);
  const [quizRespostas, setQuizRespostas] = useState<QuizResposta[]>([]);
  const [loading, setLoading] = useState(true);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [qrMode, setQrMode] = useState<'jogo' | 'album'>('jogo');
  const [newArrivalIds, setNewArrivalIds] = useState<Set<string>>(new Set());

  const knownIdsRef = useRef<Set<string> | null>(null);
  const priorityQueueRef = useRef<string[]>([]);

  const fetchLive = useCallback(async () => {
    try {
      const { evento: ev, config: cfg } = await resolveEventoAndConfig(slug);
      setEvento(ev);
      setConfig(cfg);

      let enviosQ = supabase
        .from('envios')
        .select('*')
        .order('criado_em', { ascending: false });
      let cartoesQ = supabase.from('cartoes').select('*');
      let quizQ = supabase.from('quiz_respostas').select('*');

      if (ev?.id) {
        enviosQ = enviosQ.eq('evento_id', ev.id);
        cartoesQ = cartoesQ.eq('evento_id', ev.id);
        quizQ = quizQ.eq('evento_id', ev.id);
      }

      const [enviosRes, cartoesRes, quizRes] = await Promise.all([
        enviosQ,
        cartoesQ,
        quizQ,
      ]);

      const fetchedEnvios = (enviosRes.data ?? []) as Envio[];
      setCartoes((cartoesRes.data ?? []) as Cartao[]);
      setQuizRespostas((quizRes.data ?? []) as QuizResposta[]);
      setEnvios(fetchedEnvios);

      // Detecta novas fotos desde a última atualização (15s)
      if (knownIdsRef.current === null) {
        knownIdsRef.current = new Set(fetchedEnvios.map((e) => String(e.id)));
      } else {
        const freshIds: string[] = [];
        for (const item of fetchedEnvios) {
          const idStr = String(item.id);
          if (!knownIdsRef.current.has(idStr)) {
            knownIdsRef.current.add(idStr);
            freshIds.push(idStr);
          }
        }
        if (freshIds.length > 0) {
          priorityQueueRef.current = [...freshIds, ...priorityQueueRef.current];
          setNewArrivalIds((prev) => {
            const next = new Set(prev);
            freshIds.forEach((id) => next.add(id));
            return next;
          });
        }
      }
    } catch (err) {
      console.error('Erro ao atualizar Telão Ao Vivo:', err);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    fetchLive();
    const pollTimer = window.setInterval(fetchLive, POLL_INTERVAL_MS);
    return () => window.clearInterval(pollTimer);
  }, [fetchLive]);

  useEffect(() => {
    function onFullscreenChange() {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const ranking = useMemo(
    () => computeLiveRanking(cartoes, envios, quizRespostas),
    [cartoes, envios, quizRespostas]
  );

  const safeIndex = envios.length > 0 ? currentIndex % envios.length : 0;
  const currentSlide = envios.length > 0 ? envios[safeIndex] : null;

  const goNext = useCallback(() => {
    if (envios.length === 0) return;

    // Prioriza mostrar fotos recém-chegadas antes de continuar a sequência
    while (priorityQueueRef.current.length > 0) {
      const nextNewId = priorityQueueRef.current.shift();
      const foundIdx = envios.findIndex((e) => String(e.id) === nextNewId);
      if (foundIdx !== -1) {
        setCurrentIndex(foundIdx);
        return;
      }
    }

    setCurrentIndex((prev) => (prev + 1) % envios.length);
  }, [envios]);

  const goPrev = useCallback(() => {
    if (envios.length === 0) return;
    setCurrentIndex((prev) => (prev - 1 + envios.length) % envios.length);
  }, [envios.length]);

  useEffect(() => {
    if (paused || envios.length <= 1) return;
    if (currentSlide?.tipo_midia === 'video') return;

    const timer = window.setInterval(goNext, SLIDE_DURATION_MS);
    return () => window.clearInterval(timer);
  }, [paused, envios.length, currentSlide?.tipo_midia, goNext]);

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (err) {
      console.warn('Tela cheia não suportada:', err);
    }
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const eventSlug = evento?.slug ?? slug;
  const qrUrl =
    qrMode === 'album' && config.permitir_album_convidados
      ? `${origin}${buildEventUrl(eventSlug, '/album')}`
      : `${origin}${buildEventUrl(eventSlug, '')}`;

  const isCurrentNew =
    currentSlide !== null && newArrivalIds.has(String(currentSlide.id));

  return (
    <div className="flex h-[100dvh] w-screen flex-col overflow-hidden bg-paper text-ink lg:flex-row">
      {/* Palco Principal 16:9 — Slideshow das fotos */}
      <main className="relative flex min-h-0 flex-1 flex-col justify-between p-4 sm:p-6 lg:p-8">
        {/* Barra superior discreta */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-olive/30 bg-olive-soft px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-olive">
              <span className="h-2 w-2 animate-pulse rounded-full bg-olive" />
              AO VIVO
            </span>
            <h1 className="font-editorial text-xl font-medium text-ink sm:text-2xl">
              {config.nomes_noivos}
              {config.data_casamento ? (
                <span className="ml-2 italic text-warmgray">
                  · {config.data_casamento}
                </span>
              ) : null}
            </h1>
          </div>

          {/* Controles discretos para o operador do telão */}
          <div className="flex items-center gap-1.5 opacity-80 transition hover:opacity-100">
            <span className="mr-2 hidden text-xs font-medium text-warmgray sm:inline">
              {envios.length}{' '}
              {envios.length === 1 ? 'lembrança' : 'lembranças'}
            </span>

            {envios.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={goPrev}
                  title="Foto anterior"
                  className="rounded-full border border-hairline bg-card p-2 text-ink transition hover:border-olive/50"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  title={paused ? 'Retomar slideshow' : 'Pausar slideshow'}
                  className="rounded-full border border-hairline bg-card p-2 text-ink transition hover:border-olive/50"
                >
                  {paused ? (
                    <Play className="h-4 w-4" />
                  ) : (
                    <Pause className="h-4 w-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  title="Próxima foto"
                  className="rounded-full border border-hairline bg-card p-2 text-ink transition hover:border-olive/50"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={toggleFullscreen}
              title={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia (TV / Projetor)'}
              className="rounded-full border border-hairline bg-card p-2 text-ink transition hover:border-olive/50"
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </button>

            <Link
              to="/admin"
              className="ml-1 rounded-full border border-hairline bg-card px-3 py-1.5 text-[11px] font-medium text-warmgray transition hover:text-ink"
            >
              Painel
            </Link>
          </div>
        </header>

        {/* Área do Slide */}
        <div className="my-4 flex min-h-0 flex-1 items-center justify-center">
          {loading ? (
            <p className="font-editorial text-2xl italic text-warmgray">
              Conectando ao álbum ao vivo...
            </p>
          ) : !currentSlide ? (
            <div className="max-w-lg rounded-3xl border border-hairline bg-card p-10 text-center shadow-editorial">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-olive-soft text-olive">
                <Camera className="h-6 w-6" />
              </div>
              <p className="micro-label">SAFÁRI FOTOGRÁFICO AO VIVO</p>
              <h2 className="font-editorial mt-2 text-4xl font-medium italic text-ink">
                Aguardando os primeiros flagras
              </h2>
              <p className="mt-3 text-base leading-relaxed text-warmgray">
                Escaneie o QR Code do seu cartão de papel ou o QR Code aqui ao lado
                para enviar fotos e aparecer no telão!
              </p>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={String(currentSlide.id)}
                initial={{ opacity: 0, scale: 0.985 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.01 }}
                transition={{ duration: 0.65, ease: 'easeOut' }}
                className="relative flex h-full w-full flex-col overflow-hidden rounded-3xl border border-hairline bg-card p-3 shadow-editorial-lg sm:p-4"
              >
                {/* Moldura interna com fundo suave para preservar proporção de fotos verticais ou horizontais */}
                <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-2xl bg-[#1C1C1A]">
                  {currentSlide.tipo_midia === 'imagem' && (
                    <img
                      src={currentSlide.url_midia}
                      alt=""
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-30 blur-2xl"
                    />
                  )}

                  {currentSlide.tipo_midia === 'video' ? (
                    <video
                      src={currentSlide.url_midia}
                      autoPlay
                      muted
                      playsInline
                      onEnded={goNext}
                      className="relative z-10 max-h-full max-w-full object-contain"
                    />
                  ) : (
                    <img
                      src={currentSlide.url_midia}
                      alt={currentSlide.titulo_missao}
                      className="relative z-10 max-h-full max-w-full object-contain"
                    />
                  )}

                  {isCurrentNew && (
                    <span className="absolute left-4 top-4 z-20 inline-flex items-center gap-1.5 rounded-full bg-olive px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-white shadow-md">
                      <Sparkles className="h-3.5 w-3.5" />
                      Nova foto ao vivo
                    </span>
                  )}
                </div>

                {/* Rodapé editorial tipo Polaroid */}
                <div className="flex flex-col justify-between gap-2 px-2 pb-1 pt-3.5 sm:flex-row sm:items-end">
                  <div className="min-w-0">
                    <p className="font-editorial truncate text-2xl font-medium italic text-ink sm:text-3xl">
                      {currentSlide.titulo_missao}
                    </p>
                    {currentSlide.legenda && (
                      <p className="mt-0.5 line-clamp-1 text-sm italic text-warmgray">
                        “{currentSlide.legenda}”
                      </p>
                    )}
                  </div>

                  <div className="shrink-0 text-left sm:text-right">
                    <p className="text-sm font-semibold text-olive">
                      {currentSlide.nome_convidado}
                    </p>
                    <p className="text-[11px] uppercase tracking-[0.14em] text-warmgray">
                      {formatRelativeTimePt(currentSlide.criado_em)} · {safeIndex + 1}/
                      {envios.length}
                    </p>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          )}
        </div>

        {/* Barra de progresso do slide atual */}
        {envios.length > 1 && currentSlide?.tipo_midia !== 'video' && !paused && (
          <div className="h-1 w-full overflow-hidden rounded-full bg-hairline">
            <motion.div
              key={`${String(currentSlide?.id)}-${safeIndex}`}
              initial={{ width: '0%' }}
              animate={{ width: '100%' }}
              transition={{ duration: SLIDE_DURATION_MS / 1000, ease: 'linear' }}
              className="h-full bg-olive"
            />
          </div>
        )}
      </main>

      {/* Lateral discreta: Top 5 Agentes + QR Code fixo */}
      <aside className="flex w-full shrink-0 flex-row items-stretch justify-between gap-4 border-t border-hairline bg-card px-5 py-4 lg:w-[340px] lg:flex-col lg:border-l lg:border-t-0 lg:p-7 xl:w-[380px]">
        {/* Top 5 Agentes */}
        <section className="flex-1 lg:flex-initial">
          <div className="flex items-center justify-between border-b border-hairline pb-3">
            <div>
              <p className="micro-label">RANKING AO VIVO</p>
              <h2 className="font-editorial mt-0.5 text-2xl font-medium italic text-ink">
                Top 5 Agentes
              </h2>
            </div>
            <Award className="h-5 w-5 text-olive" />
          </div>

          {ranking.length === 0 ? (
            <p className="mt-4 text-sm text-warmgray">
              Os melhores espiões aparecerão aqui em tempo real.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-hairline/70">
              {ranking.slice(0, 5).map((agent, idx) => (
                <li
                  key={String(agent.cartao_id)}
                  className={`flex items-center justify-between py-2.5 ${
                    idx === 0 ? 'font-semibold' : ''
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                        idx === 0
                          ? 'bg-olive text-white'
                          : 'bg-paper text-warmgray'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm text-ink">
                        {agent.nome_convidado}
                      </p>
                      <p className="text-[11px] text-warmgray">
                        Agente Nº {agent.numero_agente}
                      </p>
                    </div>
                  </div>
                  <span className="ml-2 rounded-full bg-olive-soft px-2.5 py-0.5 text-xs font-semibold tabular-nums text-olive">
                    {agent.pontos_totais} pts
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* QR Code fixo do álbum / jogo */}
        <section className="flex shrink-0 flex-col items-center justify-center rounded-2xl border border-hairline bg-paper/70 p-4 text-center">
          <div className="rounded-xl border border-hairline bg-white p-2 shadow-sm">
            <QrCodeImage value={qrUrl} size={136} darkColor="#2D2628" />
          </div>

          <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink">
            {qrMode === 'album' ? 'Ver Álbum Coletivo' : 'Jogar & Ver Álbum'}
          </p>
          <p className="mt-0.5 text-[11px] text-warmgray">
            Aponte a câmera do celular
          </p>

          {config.permitir_album_convidados && (
            <button
              type="button"
              onClick={() => setQrMode((m) => (m === 'jogo' ? 'album' : 'jogo'))}
              className="mt-2 rounded-full border border-hairline bg-white px-2.5 py-0.5 text-[10px] font-medium text-warmgray transition hover:text-olive"
            >
              Alternar QR: {qrMode === 'jogo' ? 'Início (/)' : 'Álbum (/album)'}
            </button>
          )}
        </section>
      </aside>
    </div>
  );
}
