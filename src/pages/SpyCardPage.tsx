import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Award,
  Check,
  ChevronRight,
  HelpCircle,
  Images,
  Loader2,
  Pencil,
  Plus,
  Video,
  WifiOff,
} from 'lucide-react';
import type {
  Cartao,
  CartaoMissao,
  ConfiguracaoCasamento,
  Envio,
  Evento,
  Missao,
  QuizResposta,
} from '../types/database';
import { DEFAULT_CONFIG, fetchWeddingConfig, supabase } from '../lib/supabase';
import {
  buildEventUrl,
  checkEventAvailability,
  fetchEventoById,
  fetchEventoBySlugOrDefault,
  LAST_EVENT_SLUG_KEY,
  mergeConfigWithEvento,
} from '../lib/eventoScope';
import { useEventTheme } from '../lib/eventThemes';
import { computeLiveRanking } from '../lib/ranking';
import { flushOfflineQueue, getQueuedCaptures } from '../lib/offlineQueue';
import { GuestNameModal } from '../components/GuestNameModal';
import { CaptureModal, type CaptureTarget } from '../components/CaptureModal';
import { CelebrationScreen } from '../components/CelebrationScreen';
import { EventUnavailableScreen } from '../components/EventUnavailableScreen';
import {
  GuestBottomNav,
  LAST_CARD_CODE_KEY,
} from '../components/GuestBottomNav';

const LOCAL_NAME_PREFIX = 'missao_casamento_agente_';

export function SpyCardPage() {
  const { codigo = '', slug } = useParams<{ codigo: string; slug?: string }>();
  const normalizedCode = codigo.trim().toUpperCase();

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [evento, setEvento] = useState<Evento | null>(null);
  useEventTheme(evento?.tema_cor);
  const [config, setConfig] = useState<ConfiguracaoCasamento>(DEFAULT_CONFIG);
  const [cartao, setCartao] = useState<Cartao | null>(null);
  const [missoesDoCartao, setMissoesDoCartao] = useState<Missao[]>([]);
  const [allCartoes, setAllCartoes] = useState<Cartao[]>([]);
  const [allEnvios, setAllEnvios] = useState<Envio[]>([]);
  const [allQuizRespostas, setAllQuizRespostas] = useState<QuizResposta[]>([]);

  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [queuedCount, setQueuedCount] = useState(0);
  const [syncToast, setSyncToast] = useState('');

  const [showNameModal, setShowNameModal] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [captureTarget, setCaptureTarget] = useState<CaptureTarget | null>(null);
  const [viewMode, setViewMode] = useState<'missions' | 'celebration'>('missions');
  const [justUploaded, setJustUploaded] = useState(false);

  const loadData = useCallback(async () => {
    if (!normalizedCode) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    try {
      setLoadError('');
      const [cfg, cardRes] = await Promise.all([
        fetchWeddingConfig(),
        supabase
          .from('cartoes')
          .select('*')
          .ilike('codigo', normalizedCode)
          .limit(1)
          .maybeSingle(),
      ]);

      setConfig(cfg);

      if (cardRes.error) {
        throw new Error(cardRes.error.message);
      }

      if (!cardRes.data) {
        const fallbackEv = await fetchEventoBySlugOrDefault(slug);
        setEvento(fallbackEv);
        setConfig(mergeConfigWithEvento(cfg, fallbackEv));
        setNotFound(true);
        setLoading(false);
        return;
      }

      const loadedCard = cardRes.data as Cartao;
      const loadedEvento = loadedCard.evento_id
        ? await fetchEventoById(loadedCard.evento_id)
        : await fetchEventoBySlugOrDefault(slug);

      if (loadedEvento && typeof window !== 'undefined') {
        localStorage.setItem(LAST_EVENT_SLUG_KEY, loadedEvento.slug);
      }
      setEvento(loadedEvento);
      setConfig(mergeConfigWithEvento(cfg, loadedEvento));
      setCartao(loadedCard);
      setNotFound(false);
      localStorage.setItem(LAST_CARD_CODE_KEY, loadedCard.codigo);

      // Carrega ligações do cartão + todas as missões relacionadas + envios, cartões e quiz filtrados por evento_id
      let cardsQ = supabase.from('cartoes').select('*');
      let enviosQ = supabase
        .from('envios')
        .select('*')
        .order('criado_em', { ascending: false });
      let quizQ = supabase.from('quiz_respostas').select('*');

      if (loadedEvento?.id) {
        cardsQ = cardsQ.eq('evento_id', loadedEvento.id);
        enviosQ = enviosQ.eq('evento_id', loadedEvento.id);
        quizQ = quizQ.eq('evento_id', loadedEvento.id);
      }

      const [cmRes, allCardsRes, allEnviosRes, quizRes] = await Promise.all([
        supabase
          .from('cartoes_missoes')
          .select('*')
          .eq('cartao_id', loadedCard.id)
          .order('ordem', { ascending: true }),
        cardsQ,
        enviosQ,
        quizQ,
      ]);

      const cartaoMissoes = (cmRes.data ?? []) as CartaoMissao[];
      const missaoIds = cartaoMissoes.map((cm) => cm.missao_id);

      let orderedMissions: Missao[] = [];
      if (missaoIds.length > 0) {
        const missoesRes = await supabase
          .from('missoes')
          .select('*')
          .in('id', missaoIds);

        const missionMap = new Map<string, Missao>();
        for (const m of (missoesRes.data ?? []) as Missao[]) {
          missionMap.set(String(m.id), m);
        }

        orderedMissions = cartaoMissoes
          .map((cm) => missionMap.get(String(cm.missao_id)))
          .filter((m): m is Missao => Boolean(m));
      }

      setMissoesDoCartao(orderedMissions);
      setAllCartoes((allCardsRes.data ?? []) as Cartao[]);
      setAllEnvios((allEnviosRes.data ?? []) as Envio[]);
      setAllQuizRespostas((quizRes.data ?? []) as QuizResposta[]);

      if (loadedCard.nome_convidado?.trim()) {
        localStorage.setItem(
          `${LOCAL_NAME_PREFIX}${loadedCard.codigo}`,
          loadedCard.nome_convidado.trim()
        );
      } else {
        setShowNameModal(true);
      }
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Erro ao carregar seu cartão de missões.'
      );
    } finally {
      setLoading(false);
    }
  }, [normalizedCode, slug]);

  const refreshQueueCount = useCallback(async () => {
    const items = await getQueuedCaptures(normalizedCode);
    setQueuedCount(items.length);
  }, [normalizedCode]);

  const tryFlushQueue = useCallback(async () => {
    const { sentCount, remainingCount } = await flushOfflineQueue(normalizedCode);
    setQueuedCount(remainingCount);
    if (sentCount > 0) {
      setSyncToast(
        `${sentCount} ${
          sentCount === 1 ? 'foto pendente enviada' : 'fotos pendentes enviadas'
        } automaticamente para o álbum!`
      );
      await loadData();
      window.setTimeout(() => setSyncToast(''), 6000);
    }
  }, [normalizedCode, loadData]);

  useEffect(() => {
    loadData();
    refreshQueueCount();
    if (navigator.onLine) {
      tryFlushQueue();
    }

    const onOnline = () => {
      setIsOnline(true);
      tryFlushQueue();
    };
    const onOffline = () => {
      setIsOnline(false);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [loadData, refreshQueueCount, tryFlushQueue]);

  const cardEnvios = useMemo(() => {
    if (!cartao) return [];
    return allEnvios.filter((e) => String(e.cartao_id) === String(cartao.id));
  }, [allEnvios, cartao]);

  const envioByMissionId = useMemo(() => {
    const map = new Map<string, Envio>();
    for (const envio of cardEnvios) {
      if (envio.missao_id !== null && envio.missao_id !== undefined) {
        const key = String(envio.missao_id);
        if (!map.has(key)) {
          map.set(key, envio);
        }
      }
    }
    return map;
  }, [cardEnvios]);

  const completedMissionIds = useMemo(() => {
    const set = new Set<string>();
    for (const m of missoesDoCartao) {
      if (envioByMissionId.has(String(m.id))) {
        set.add(String(m.id));
      }
    }
    return set;
  }, [missoesDoCartao, envioByMissionId]);

  const extraEnvios = useMemo(
    () => cardEnvios.filter((e) => e.missao_id === null || e.missao_id === undefined),
    [cardEnvios]
  );

  const ranking = useMemo(
    () => computeLiveRanking(allCartoes, allEnvios, allQuizRespostas),
    [allCartoes, allEnvios, allQuizRespostas]
  );

  async function handleSaveGuestName(nome: string) {
    if (!cartao) return;
    const { error } = await supabase
      .from('cartoes')
      .update({ nome_convidado: nome })
      .eq('id', cartao.id);

    if (error) {
      throw new Error(`Não foi possível salvar seu nome: ${error.message}`);
    }

    localStorage.setItem(`${LOCAL_NAME_PREFIX}${cartao.codigo}`, nome);
    setCartao((prev) => (prev ? { ...prev, nome_convidado: nome } : prev));
    setAllCartoes((prev) =>
      prev.map((c) => (String(c.id) === String(cartao.id) ? { ...c, nome_convidado: nome } : c))
    );
    setShowNameModal(false);
    setEditingName(false);
  }

  async function handleAfterUpload(isNewCapture: boolean) {
    setCaptureTarget(null);
    await loadData();
    setJustUploaded(isNewCapture);
    setViewMode('celebration');
  }

  async function handleQueuedOffline() {
    setCaptureTarget(null);
    await refreshQueueCount();
  }

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center px-6 text-center">
        <Loader2 className="h-7 w-7 animate-spin text-olive" />
        <p className="font-editorial mt-3 text-xl italic text-warmgray">
          Abrindo seu envelope secreto...
        </p>
      </div>
    );
  }

  if (notFound || !cartao) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center px-5 py-10">
        <div className="w-full max-w-sm rounded-3xl border border-hairline bg-card p-8 text-center shadow-editorial">
          <p className="micro-label">CÓDIGO INVÁLIDO</p>
          <h1 className="font-editorial mt-2 text-3xl font-medium italic text-ink">
            Cartão não encontrado
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-warmgray">
            Não encontramos nenhum cartão com o código{' '}
            <span className="font-semibold text-ink">{normalizedCode || 'informado'}</span>.
          </p>
          <Link
            to={buildEventUrl(evento?.slug ?? slug, '')}
            className="mt-6 inline-flex w-full items-center justify-center rounded-2xl bg-olive px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-olive-hover"
          >
            Digitar outro código
          </Link>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center px-5 py-10">
        <div className="w-full max-w-sm rounded-3xl border border-hairline bg-card p-8 text-center shadow-editorial">
          <p className="micro-label">AVISO</p>
          <h1 className="font-editorial mt-2 text-2xl font-medium text-ink">
            Ops, algo saiu do esperado
          </h1>
          <p className="mt-2 text-sm text-warmgray">{loadError}</p>
          <button
            type="button"
            onClick={loadData}
            className="mt-5 w-full rounded-2xl bg-olive px-5 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-white"
          >
            Tentar novamente
          </button>
        </div>
      </div>
    );
  }

  const availability = checkEventAvailability(evento, {
    moduleKey: 'missoes_album',
  });
  if (!availability.allowed) {
    return <EventUnavailableScreen evento={evento} availability={availability} />;
  }

  const eventSlug = evento?.slug ?? slug;
  const totalMain = missoesDoCartao.length || 5;
  const completedCount = completedMissionIds.size;
  const progressPercent = totalMain > 0 ? Math.round((completedCount / totalMain) * 100) : 0;
  const guestDisplayName =
    cartao.nome_convidado?.trim() || `Agente Nº ${cartao.numero_agente}`;

  const localStoredSuggestion =
    localStorage.getItem(`${LOCAL_NAME_PREFIX}${cartao.codigo}`) || '';

  return (
    <div className="min-h-[100dvh]">
      <GuestNameModal
        isOpen={showNameModal || editingName}
        numeroAgente={cartao.numero_agente}
        initialName={cartao.nome_convidado || localStoredSuggestion}
        onSave={handleSaveGuestName}
        allowClose={editingName && Boolean(cartao.nome_convidado?.trim())}
        onClose={() => setEditingName(false)}
      />

      <CaptureModal
        target={captureTarget}
        cartaoId={cartao.id}
        codigoCartao={cartao.codigo}
        eventoId={evento?.id ?? cartao.evento_id ?? null}
        nomeConvidado={guestDisplayName}
        permitirVideos={config.permitir_videos}
        onClose={() => setCaptureTarget(null)}
        onUploaded={handleAfterUpload}
        onQueuedOffline={handleQueuedOffline}
      />

      {/* Banner de fila offline / reconexão */}
      {(!isOnline || queuedCount > 0) && (
        <div className="sticky top-0 z-30 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs font-medium text-amber-900 shadow-sm">
          <span className="inline-flex items-center gap-1.5">
            <WifiOff className="h-3.5 w-3.5 shrink-0" />
            {queuedCount > 0
              ? `Sem sinal — ${queuedCount} ${
                  queuedCount === 1 ? 'foto na fila' : 'fotos na fila'
                }, enviaremos assim que a internet voltar`
              : 'Você está sem internet. Suas fotos serão salvas na fila e enviadas quando o sinal voltar.'}
          </span>
        </div>
      )}

      {syncToast && (
        <div className="sticky top-0 z-30 border-b border-olive/30 bg-olive-soft px-4 py-2.5 text-center text-xs font-semibold text-olive">
          {syncToast}
        </div>
      )}

      {viewMode === 'celebration' ? (
        <CelebrationScreen
          justUploaded={justUploaded}
          cartaoId={cartao.id}
          missoesDoCartao={missoesDoCartao}
          completedMissionIds={completedMissionIds}
          extrasCount={extraEnvios.length}
          ranking={ranking}
          permitirAlbumConvidados={config.permitir_album_convidados}
          albumUrl={buildEventUrl(eventSlug, '/album')}
          onBackToMissions={() => {
            setJustUploaded(false);
            setViewMode('missions');
          }}
          onSelectMission={(missao) => {
            setViewMode('missions');
            setCaptureTarget({ missao });
          }}
        />
      ) : (
        <motion.main
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mx-auto max-w-md px-5 pb-24 pt-7"
        >
          {/* Cabeçalho */}
          <header className="text-center">
            <div className="flex items-center justify-center gap-2">
              <p className="micro-label">
                A MISSÃO SECRETA · AGENTE Nº {cartao.numero_agente}
              </p>
              {cartao.nome_convidado && (
                <button
                  type="button"
                  onClick={() => setEditingName(true)}
                  title="Alterar meu nome"
                  className="inline-flex items-center gap-1 rounded-full border border-hairline bg-card px-2 py-0.5 text-[10px] font-medium text-warmgray transition hover:border-olive/40 hover:text-olive"
                >
                  {cartao.nome_convidado}
                  <Pencil className="h-2.5 w-2.5" />
                </button>
              )}
            </div>

            <h1 className="font-editorial mt-2 text-4xl font-medium italic text-ink sm:text-[42px]">
              Sua missão
            </h1>

            <p className="mx-auto mt-2 max-w-[300px] text-sm leading-relaxed text-warmgray">
              Escolha uma cena e capture durante o casamento. Complete todas.
            </p>

            {/* Barra de progresso */}
            <div className="mt-5 flex items-center gap-3">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-hairline">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${progressPercent}%` }}
                  transition={{ duration: 0.45, ease: 'easeOut' }}
                  className="h-full rounded-full bg-olive"
                />
              </div>
              <span className="text-xs font-medium tabular-nums text-warmgray">
                {completedCount} / {totalMain}
              </span>
            </div>
          </header>

          {/* Grid de Missões (2 colunas) */}
          <section className="mt-6 grid grid-cols-2 gap-3">
            {missoesDoCartao.map((missao, idx) => {
              const envio = envioByMissionId.get(String(missao.id));
              const isCompleted = Boolean(envio);
              const numberLabel = String(idx + 1).padStart(2, '0');

              return (
                <motion.button
                  key={String(missao.id)}
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  onClick={() =>
                    setCaptureTarget({
                      missao,
                      existingEnvioId: envio?.id ?? null,
                      existingUrl: envio?.url_midia ?? null,
                    })
                  }
                  className={`group relative flex min-h-[168px] flex-col justify-between overflow-hidden rounded-2xl border p-4 text-left transition ${
                    isCompleted
                      ? 'border-olive/45 bg-card shadow-editorial'
                      : 'border-hairline bg-card shadow-editorial hover:border-olive/40'
                  }`}
                >
                  {/* Topo: número e status */}
                  <div className="relative z-10 flex w-full items-center justify-between">
                    <span className="font-editorial text-2xl font-normal leading-none text-ink">
                      {numberLabel}
                    </span>

                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full border transition ${
                        isCompleted
                          ? 'border-olive bg-olive text-white'
                          : 'border-hairline bg-paper text-transparent group-hover:border-olive/40'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                    </span>
                  </div>

                  {/* Título da missão */}
                  <div className="relative z-10 my-2.5">
                    <p className="text-[13px] font-medium leading-snug text-ink">
                      {missao.titulo}
                    </p>
                  </div>

                  {/* Rodapé: thumbnail se concluída ou CAPTURAR -> */}
                  {envio ? (
                    <div className="relative z-10 mt-1 flex items-center gap-2">
                      <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-hairline bg-paper">
                        {envio.tipo_midia === 'video' ? (
                          <div className="flex h-full w-full items-center justify-center bg-ink/85 text-white">
                            <Video className="h-4 w-4" />
                          </div>
                        ) : (
                          <img
                            src={envio.url_midia}
                            alt={missao.titulo}
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-olive">
                        Capturada · Trocar
                      </span>
                    </div>
                  ) : (
                    <span className="relative z-10 text-[10px] font-semibold uppercase tracking-[0.16em] text-warmgray transition group-hover:text-olive">
                      CAPTURAR →
                    </span>
                  )}
                </motion.button>
              );
            })}

            {/* 6º card: Algo que você flagrou (missão extra livre) */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.98 }}
              onClick={() => setCaptureTarget({ missao: null })}
              className="group relative flex min-h-[168px] flex-col justify-between rounded-2xl border border-dashed border-olive/35 bg-card/90 p-4 text-left shadow-editorial transition hover:border-olive hover:bg-card"
            >
              <div className="flex w-full items-center justify-between">
                <span className="font-editorial text-2xl font-normal leading-none text-olive">
                  +
                </span>
                {extraEnvios.length > 0 ? (
                  <span className="rounded-full bg-olive-soft px-2 py-0.5 text-[10px] font-semibold text-olive">
                    +{extraEnvios.length}
                  </span>
                ) : (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border border-hairline bg-paper text-warmgray">
                    <Plus className="h-3.5 w-3.5" />
                  </span>
                )}
              </div>

              <div className="my-2.5">
                <p className="text-[13px] font-medium leading-snug text-ink">
                  Algo que você flagrou
                </p>
                <p className="mt-1 text-[11px] text-warmgray">
                  Momento livre extra
                </p>
              </div>

              <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-olive">
                CAPTURAR →
              </span>
            </motion.button>
          </section>

          {/* Rodapé com classificação e álbum */}
          <footer className="mt-6 space-y-2.5">
            <button
              type="button"
              onClick={() => {
                setJustUploaded(false);
                setViewMode('celebration');
              }}
              className="flex w-full items-center justify-between rounded-2xl border border-hairline bg-card px-4 py-3.5 text-left shadow-editorial transition hover:border-olive/40"
            >
              <span className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-olive-soft text-olive">
                  <Award className="h-4 w-4" strokeWidth={1.8} />
                </span>
                <span className="text-sm font-medium text-ink">
                  Classificação de agentes
                </span>
              </span>
              <ChevronRight className="h-4 w-4 text-warmgray" />
            </button>

            {(evento?.modulos_ativos.quiz_cofre ?? true) && (
              <Link
                to={buildEventUrl(eventSlug, '/quiz')}
                className="flex w-full items-center justify-between rounded-2xl border border-hairline bg-card px-4 py-3.5 text-left shadow-editorial transition hover:border-olive/40"
              >
                <span className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-olive-soft text-olive">
                    <HelpCircle className="h-4 w-4" strokeWidth={1.8} />
                  </span>
                  <span className="text-sm font-medium text-ink">
                    Quiz do Casal (+25 pts por acerto)
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 text-warmgray" />
              </Link>
            )}

            {config.permitir_album_convidados && (
              <Link
                to={buildEventUrl(eventSlug, '/album')}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-hairline bg-paper/60 px-4 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-ink transition hover:border-olive/40 hover:bg-card"
              >
                <Images className="h-4 w-4 text-olive" />
                Ver Álbum Coletivo
              </Link>
            )}
          </footer>
        </motion.main>
      )}
      <GuestBottomNav slug={eventSlug} modulos={evento?.modulos_ativos} />
    </div>
  );
}
