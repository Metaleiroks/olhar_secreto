import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Award,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Gift,
  Heart,
  HeartHandshake,
  Loader2,
  Music,
  Share2,
  Sparkles,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import type {
  CardapioItem,
  Cartao,
  CofreMemoria,
  ConfiguracaoCasamento,
  ContribuicaoGravata,
  Convidado,
  Envio,
  Evento,
  PedidoMusica,
  QuizResposta,
} from '../types/database';
import {
  DEFAULT_CONFIG,
  formatCurrencyBRL,
  supabase,
} from '../lib/supabase';
import {
  buildEventUrl,
  checkEventAvailability,
  resolveEventoAndConfig,
} from '../lib/eventoScope';
import { useEventTheme } from '../lib/eventThemes';
import { computeLiveRanking } from '../lib/ranking';
import { EventUnavailableScreen } from '../components/EventUnavailableScreen';

export function ResumoPage() {
  const { slug } = useParams<{ slug?: string }>();
  const [loading, setLoading] = useState(true);
  const [evento, setEvento] = useState<Evento | null>(null);
  useEventTheme(evento?.tema_cor);
  const [config, setConfig] = useState<ConfiguracaoCasamento>(DEFAULT_CONFIG);
  const [envios, setEnvios] = useState<Envio[]>([]);
  const [cartoes, setCartoes] = useState<Cartao[]>([]);
  const [convidados, setConvidados] = useState<Convidado[]>([]);
  const [cardapio, setCardapio] = useState<CardapioItem[]>([]);
  const [musicas, setMusicas] = useState<PedidoMusica[]>([]);
  const [contribuicoes, setContribuicoes] = useState<ContribuicaoGravata[]>([]);
  const [memorias, setMemorias] = useState<CofreMemoria[]>([]);
  const [quizRespostas, setQuizRespostas] = useState<QuizResposta[]>([]);

  const [slideIdx, setSlideIdx] = useState(0);
  const [copiedShare, setCopiedShare] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const { evento: ev, config: cfg } = await resolveEventoAndConfig(slug);
      setEvento(ev);
      setConfig(cfg);

      let enviosQ = supabase
        .from('envios')
        .select('*')
        .order('criado_em', { ascending: false });
      let cartoesQ = supabase.from('cartoes').select('*');
      let guestsQ = supabase.from('convidados').select('*');
      let menuQ = supabase
        .from('cardapio_itens')
        .select('*')
        .order('curtidas', { ascending: false });
      let songsQ = supabase
        .from('pedidos_musica')
        .select('*')
        .neq('status', 'bloqueada')
        .order('votos', { ascending: false });
      let contribQ = supabase.from('contribuicoes_gravata').select('*');
      let memQ = supabase.from('cofre_memorias').select('*');
      let quizQ = supabase.from('quiz_respostas').select('*');

      if (ev?.id) {
        enviosQ = enviosQ.eq('evento_id', ev.id);
        cartoesQ = cartoesQ.eq('evento_id', ev.id);
        guestsQ = guestsQ.eq('evento_id', ev.id);
        menuQ = menuQ.eq('evento_id', ev.id);
        songsQ = songsQ.eq('evento_id', ev.id);
        contribQ = contribQ.eq('evento_id', ev.id);
        memQ = memQ.eq('evento_id', ev.id);
        quizQ = quizQ.eq('evento_id', ev.id);
      }

      const [
        enviosRes,
        cartoesRes,
        guestsRes,
        menuRes,
        songsRes,
        contribRes,
        memRes,
        quizRes,
      ] = await Promise.all([
        enviosQ,
        cartoesQ,
        guestsQ,
        menuQ,
        songsQ,
        contribQ,
        memQ,
        quizQ,
      ]);

      setEnvios((enviosRes.data ?? []) as Envio[]);
      setCartoes((cartoesRes.data ?? []) as Cartao[]);
      setConvidados((guestsRes.data ?? []) as Convidado[]);
      setCardapio((menuRes.data ?? []) as CardapioItem[]);
      setMusicas((songsRes.data ?? []) as PedidoMusica[]);
      setContribuicoes((contribRes.data ?? []) as ContribuicaoGravata[]);
      setMemorias((memRes.data ?? []) as CofreMemoria[]);
      setQuizRespostas((quizRes.data ?? []) as QuizResposta[]);
    } catch (err) {
      console.error('Erro ao carregar resumo:', err);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const ranking = useMemo(
    () => computeLiveRanking(cartoes, envios, quizRespostas),
    [cartoes, envios, quizRespostas]
  );

  const champion = ranking[0] ?? null;
  const championPhoto = useMemo(() => {
    if (!champion) return null;
    return (
      envios.find(
        (e) =>
          String(e.cartao_id) === String(champion.cartao_id) &&
          e.tipo_midia === 'imagem'
      ) ?? null
    );
  }, [champion, envios]);

  const topDish = cardapio[0] ?? null;
  const top3Songs = musicas.slice(0, 3);
  const presentesCount = convidados.filter(
    (g) => g.chegou || g.status_presenca === 'Presente'
  ).length;
  const totalGravata = contribuicoes.reduce(
    (sum, item) => sum + (Number(item.valor) || 0),
    0
  );

  const totalSlides = 6;

  async function handleShare() {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Resumo da Festa — ${config.nomes_noivos}`,
          text: 'Confira a retrospectiva oficial do nosso casamento!',
          url: shareUrl,
        });
        return;
      } catch {
        // fallback para copiar link
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2500);
    } catch {
      // noop
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center px-6 text-center">
        <Loader2 className="h-7 w-7 animate-spin text-olive" />
        <p className="font-editorial mt-3 text-xl italic text-warmgray">
          Montando a retrospectiva da festa...
        </p>
      </div>
    );
  }

  const availability = checkEventAvailability(evento, {
    isAlbum: true,
    slugProvided: Boolean(slug),
  });
  if (!availability.allowed) {
    return <EventUnavailableScreen evento={evento} availability={availability} />;
  }

  const eventSlug = evento?.slug ?? slug;

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-between bg-[#2B1F23] px-4 py-5 text-white">
      {/* Barra superior estilo Stories / Wrapped */}
      <div className="w-full max-w-md space-y-3">
        <div className="flex gap-1.5">
          {Array.from({ length: totalSlides }, (_, idx) => (
            <button
              key={idx}
              type="button"
              aria-label={`Card ${idx + 1}`}
              onClick={() => setSlideIdx(idx)}
              className="h-1 flex-1 overflow-hidden rounded-full bg-white/25"
            >
              <div
                className={`h-full transition-all duration-300 ${
                  idx <= slideIdx ? 'w-full bg-[#F7E8EB]' : 'w-0'
                }`}
              />
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between">
          <Link
            to={buildEventUrl(eventSlug, '')}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-white/90 hover:bg-white/20"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Início
          </Link>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#B86B77] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#9E5561]"
          >
            {copiedShare ? (
              <>
                <Check className="h-3.5 w-3.5" />
                Link copiado!
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5" />
                Compartilhar
              </>
            )}
          </button>
        </div>
      </div>

      {/* Card Vertical Wrapped */}
      <div className="my-4 flex w-full max-w-md flex-1 items-center justify-center">
        <AnimatePresence mode="wait">
          <motion.div
            key={slideIdx}
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.98 }}
            transition={{ duration: 0.35 }}
            className="relative flex min-h-[490px] w-full flex-col justify-between overflow-hidden rounded-3xl border border-hairline bg-paper p-7 text-ink shadow-editorial-lg"
          >
            {/* Slide 0: Capa */}
            {slideIdx === 0 && (
              <>
                <div className="flex items-center justify-between">
                  <span className="micro-label text-olive">RETROSPECTIVA OFICIAL</span>
                  <Sparkles className="h-5 w-5 text-olive" />
                </div>

                <div className="my-auto py-8 text-center">
                  <p className="micro-label">NOSSO GRANDE DIA EM NÚMEROS</p>
                  <h1 className="font-editorial mt-3 text-5xl font-medium italic leading-tight text-ink">
                    {config.nomes_noivos}
                  </h1>
                  {config.data_casamento && (
                    <p className="font-editorial mt-2 text-xl italic text-olive">
                      {config.data_casamento}
                    </p>
                  )}
                  <div className="mx-auto my-6 h-px w-20 bg-hairline" />
                  <p className="text-sm leading-relaxed text-warmgray">
                    Reviva os melhores momentos, os destaques do safári fotográfico e
                    tudo o que marcou a nossa festa.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSlideIdx(1)}
                  className="w-full rounded-2xl bg-olive py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-white"
                >
                  Começar Retrospectiva →
                </button>
              </>
            )}

            {/* Slide 1: Fotos + Convidados Presentes */}
            {slideIdx === 1 && (
              <>
                <div className="flex items-center justify-between">
                  <span className="micro-label text-olive">REGISTROS &amp; PRESENÇA</span>
                  <Camera className="h-5 w-5 text-olive" />
                </div>

                <div className="my-auto space-y-5">
                  <div className="rounded-2xl border border-hairline bg-card p-5 text-center shadow-editorial">
                    <p className="font-editorial text-6xl font-medium text-olive">
                      {envios.length}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-ink">
                      {envios.length === 1
                        ? 'foto e vídeo capturado'
                        : 'fotos e vídeos capturados'}
                    </p>
                    <p className="text-xs text-warmgray">
                      pelos olhares secretos dos convidados
                    </p>
                  </div>

                  <div className="rounded-2xl border border-hairline bg-card p-5 text-center shadow-editorial">
                    <div className="flex items-center justify-center gap-2 text-ink">
                      <Users className="h-5 w-5 text-olive" />
                      <span className="font-editorial text-5xl font-medium">
                        {presentesCount}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-ink">
                      convidados com check-in presente
                    </p>
                  </div>
                </div>

                <p className="text-center text-xs italic text-warmgray">
                  Cada clique guardou um ângulo único do casamento.
                </p>
              </>
            )}

            {/* Slide 2: Agente Campeão */}
            {slideIdx === 2 && (
              <>
                <div className="flex items-center justify-between">
                  <span className="micro-label text-olive">SAFÁRI FOTOGRÁFICO</span>
                  <Award className="h-5 w-5 text-olive" />
                </div>

                <div className="my-auto text-center">
                  <p className="micro-label">O AGENTE CAMPEÃO</p>
                  {champion ? (
                    <>
                      <h2 className="font-editorial mt-2 text-4xl font-medium italic text-ink">
                        {champion.nome_convidado}
                      </h2>
                      <p className="mt-1 text-xs font-semibold uppercase tracking-widest text-olive">
                        1.º Lugar · {champion.pontos_totais} pts ({champion.total_cenas}{' '}
                        cenas
                        {champion.pontos_quiz > 0
                          ? ` + ${champion.pontos_quiz} quiz`
                          : ''}
                        )
                      </p>

                      {championPhoto && (
                        <div className="mx-auto mt-4 max-w-[230px] rounded-lg border border-hairline bg-card p-2 pb-4 shadow-editorial">
                          <img
                            src={championPhoto.url_midia}
                            alt={championPhoto.titulo_missao}
                            className="aspect-[4/4] w-full rounded-[4px] object-cover"
                          />
                          <p className="font-editorial mt-2 line-clamp-1 text-sm italic text-ink">
                            {championPhoto.titulo_missao}
                          </p>
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="mt-4 text-sm text-warmgray">
                      Nenhuma pontuação registrada ainda.
                    </p>
                  )}
                </div>

                <p className="text-center text-xs italic text-warmgray">
                  Olhos atentos e câmera sempre pronta!
                </p>
              </>
            )}

            {/* Slide 3: Prato/Drink mais curtido */}
            {slideIdx === 3 && (
              <>
                <div className="flex items-center justify-between">
                  <span className="micro-label text-olive">CARDÁPIO DIGITAL</span>
                  <UtensilsCrossed className="h-5 w-5 text-olive" />
                </div>

                <div className="my-auto text-center">
                  <p className="micro-label">O FAVORITO DA NOITE</p>
                  {topDish ? (
                    <div className="mt-4 rounded-3xl border border-hairline bg-card p-5 shadow-editorial">
                      {topDish.url_foto && (
                        <img
                          src={topDish.url_foto}
                          alt={topDish.titulo}
                          className="mb-3 h-40 w-full rounded-2xl object-cover"
                        />
                      )}
                      <span className="rounded-full bg-paper px-3 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-warmgray">
                        {topDish.categoria}
                      </span>
                      <h2 className="font-editorial mt-2 text-3xl font-medium italic text-ink">
                        {topDish.titulo}
                      </h2>
                      <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-olive-soft px-3.5 py-1 text-xs font-semibold text-olive">
                        <Heart className="h-3.5 w-3.5 fill-olive" />
                        {topDish.curtidas || 0} curtidas dos convidados
                      </p>
                    </div>
                  ) : (
                    <p className="mt-4 text-sm text-warmgray">
                      Nenhum prato curtido ainda no cardápio.
                    </p>
                  )}
                </div>

                <p className="text-center text-xs italic text-warmgray">
                  Sabor aprovado por unanimidade.
                </p>
              </>
            )}

            {/* Slide 4: Top 3 Músicas do DJ */}
            {slideIdx === 4 && (
              <>
                <div className="flex items-center justify-between">
                  <span className="micro-label text-olive">PISTA DE DANÇA</span>
                  <Music className="h-5 w-5 text-olive" />
                </div>

                <div className="my-auto">
                  <p className="micro-label text-center">TOP 3 MÚSICAS MAIS PEDIDAS</p>
                  <h2 className="font-editorial mt-1 text-center text-3xl font-medium italic text-ink">
                    Trilha Sonora da Festa
                  </h2>

                  {top3Songs.length === 0 ? (
                    <p className="mt-6 text-center text-sm text-warmgray">
                      Nenhuma música pedida ainda.
                    </p>
                  ) : (
                    <ul className="mt-5 space-y-3">
                      {top3Songs.map((song, idx) => (
                        <li
                          key={song.id}
                          className="flex items-center justify-between gap-3 rounded-2xl border border-hairline bg-card p-4 shadow-editorial"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="font-editorial text-2xl font-semibold text-olive">
                              {idx + 1}.º
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-ink">
                                {song.titulo_musica}
                              </p>
                              <p className="truncate text-xs text-warmgray">
                                {song.artista}
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 rounded-full bg-olive-soft px-2.5 py-1 text-xs font-semibold text-olive">
                            {song.votos} votos
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <p className="text-center text-xs italic text-warmgray">
                  Os hits que colocaram todo mundo para dançar.
                </p>
              </>
            )}

            {/* Slide 5: Gravata + Cofre de Memórias */}
            {slideIdx === 5 && (
              <>
                <div className="flex items-center justify-between">
                  <span className="micro-label text-olive">CARINHO &amp; RECADOS</span>
                  <Gift className="h-5 w-5 text-olive" />
                </div>

                <div className="my-auto space-y-4">
                  <div className="rounded-2xl border border-hairline bg-card p-5 text-center shadow-editorial">
                    <p className="micro-label">OPERAÇÃO GRAVATA PIX</p>
                    <p className="font-editorial mt-1 text-4xl font-medium text-olive">
                      {formatCurrencyBRL(totalGravata)}
                    </p>
                    <p className="mt-1 text-xs text-warmgray">
                      arrecadados em {contribuicoes.length} contribuições
                    </p>
                  </div>

                  <div className="rounded-2xl border border-hairline bg-card p-5 text-center shadow-editorial">
                    <div className="flex items-center justify-center gap-2">
                      <HeartHandshake className="h-5 w-5 text-olive" />
                      <span className="font-editorial text-4xl font-medium text-ink">
                        {memorias.length}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-medium text-ink">
                      cartas e áudios guardados no Cofre de Memórias
                    </p>
                  </div>
                </div>

                <Link
                  to={buildEventUrl(eventSlug, '/album')}
                  className="block w-full rounded-2xl bg-olive py-3.5 text-center text-xs font-semibold uppercase tracking-[0.18em] text-white"
                >
                  Abrir Álbum Completo
                </Link>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Navegação inferior */}
      <div className="flex w-full max-w-md items-center justify-between gap-4">
        <button
          type="button"
          disabled={slideIdx === 0}
          onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
          className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-medium text-white disabled:opacity-35"
        >
          <ChevronLeft className="h-4 w-4" />
          Anterior
        </button>

        <span className="text-xs text-white/70">
          {slideIdx + 1} / {totalSlides}
        </span>

        <button
          type="button"
          disabled={slideIdx === totalSlides - 1}
          onClick={() => setSlideIdx((i) => Math.min(totalSlides - 1, i + 1))}
          className="inline-flex items-center gap-1 rounded-full bg-olive px-4 py-2 text-xs font-semibold text-white disabled:opacity-35"
        >
          Próximo
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
