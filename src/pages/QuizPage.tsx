import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  ArrowRight,
  Award,
  Check,
  HelpCircle,
  Loader2,
  X,
} from 'lucide-react';
import type {
  Cartao,
  ConfiguracaoCasamento,
  Evento,
  QuizPergunta,
  QuizResposta,
} from '../types/database';
import { DEFAULT_CONFIG, supabase } from '../lib/supabase';
import {
  buildEventUrl,
  checkEventAvailability,
  resolveEventoAndConfig,
} from '../lib/eventoScope';
import { useEventTheme } from '../lib/eventThemes';
import { POINTS_PER_QUIZ_HIT } from '../lib/ranking';
import { GuestBottomNav, LAST_CARD_CODE_KEY } from '../components/GuestBottomNav';
import { EventUnavailableScreen } from '../components/EventUnavailableScreen';

const QUIZ_LOCAL_PLAYED_KEY = 'missao_casamento_quiz_played';

export function QuizPage() {
  const { slug } = useParams<{ slug?: string }>();
  const [loading, setLoading] = useState(true);
  const [evento, setEvento] = useState<Evento | null>(null);
  useEventTheme(evento?.tema_cor);
  const [config, setConfig] = useState<ConfiguracaoCasamento>(DEFAULT_CONFIG);
  const [perguntas, setPerguntas] = useState<QuizPergunta[]>([]);

  const [cartao, setCartao] = useState<Cartao | null>(null);
  const [guestNameInput, setGuestNameInput] = useState('');
  const [existingResult, setExistingResult] = useState<QuizResposta | null>(null);

  const [started, setStarted] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [hits, setHits] = useState(0);
  const [finished, setFinished] = useState(false);
  const [savingResult, setSavingResult] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const lastCode = localStorage.getItem(LAST_CARD_CODE_KEY)?.trim() || '';
      const { evento: ev, config: cfg } = await resolveEventoAndConfig(slug);
      setEvento(ev);
      setConfig(cfg);

      let quizQ = supabase
        .from('quiz_perguntas')
        .select('*')
        .order('ordem', { ascending: true });
      if (ev?.id) {
        quizQ = quizQ.eq('evento_id', ev.id);
      }

      let cardQ = lastCode
        ? supabase.from('cartoes').select('*').ilike('codigo', lastCode)
        : null;
      if (cardQ && ev?.id) {
        cardQ = cardQ.eq('evento_id', ev.id);
      }

      const [qRes, cardRes] = await Promise.all([
        quizQ,
        cardQ ? cardQ.limit(1).maybeSingle() : Promise.resolve({ data: null }),
      ]);

      setPerguntas((qRes.data ?? []) as QuizPergunta[]);

      const loadedCard = (cardRes.data as Cartao | null) ?? null;
      setCartao(loadedCard);

      if (loadedCard?.nome_convidado) {
        setGuestNameInput(loadedCard.nome_convidado);
      }

      if (loadedCard) {
        const { data: respData } = await supabase
          .from('quiz_respostas')
          .select('*')
          .eq('cartao_id', loadedCard.id)
          .limit(1)
          .maybeSingle();

        if (respData) {
          setExistingResult(respData as QuizResposta);
        }
      } else {
        const localSaved = localStorage.getItem(QUIZ_LOCAL_PLAYED_KEY);
        if (localSaved) {
          try {
            setExistingResult(JSON.parse(localSaved) as QuizResposta);
          } catch {
            // noop
          }
        }
      }
    } catch (err) {
      console.error('Erro ao carregar Quiz:', err);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function handleStartQuiz(e: FormEvent) {
    e.preventDefault();
    if (!guestNameInput.trim() && !cartao?.nome_convidado) return;
    setStarted(true);
  }

  async function finishAndSave(finalHits: number) {
    setSavingResult(true);
    const pontos = finalHits * POINTS_PER_QUIZ_HIT;
    const nome =
      cartao?.nome_convidado?.trim() ||
      guestNameInput.trim() ||
      (cartao ? `Agente Nº ${cartao.numero_agente}` : 'Convidado');

    try {
      const { data, error } = await supabase
        .from('quiz_respostas')
        .insert({
          cartao_id: cartao ? String(cartao.id) : null,
          nome_convidado: nome,
          acertos: finalHits,
          pontos_ganhos: pontos,
          evento_id: evento?.id ?? null,
        })
        .select()
        .single();

      if (error) throw error;

      const saved = data as QuizResposta;
      setExistingResult(saved);
      if (!cartao) {
        localStorage.setItem(QUIZ_LOCAL_PLAYED_KEY, JSON.stringify(saved));
      }

      confetti({
        particleCount: 85,
        spread: 75,
        origin: { y: 0.35 },
        colors: ['#B86B77', '#D99BA5', '#F7E8EB', '#D4AF37', '#2D2628'],
      });
    } catch (err) {
      console.error('Erro ao salvar pontuação do Quiz:', err);
    } finally {
      setSavingResult(false);
      setFinished(true);
    }
  }

  function handleSelectOption(optIdx: number) {
    if (selectedOption !== null) return;
    const currentQ = perguntas[currentIdx];
    if (!currentQ) return;

    setSelectedOption(optIdx);
    const isCorrect = optIdx === currentQ.indice_correta;
    const nextHits = isCorrect ? hits + 1 : hits;
    if (isCorrect) setHits(nextHits);

    window.setTimeout(() => {
      if (currentIdx + 1 < perguntas.length) {
        setCurrentIdx((prev) => prev + 1);
        setSelectedOption(null);
      } else {
        finishAndSave(nextHits);
      }
    }, 1150);
  }

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center px-6 text-center">
        <Loader2 className="h-7 w-7 animate-spin text-olive" />
        <p className="font-editorial mt-3 text-xl italic text-warmgray">
          Preparando o Quiz do Casal...
        </p>
        <GuestBottomNav slug={evento?.slug ?? slug} modulos={evento?.modulos_ativos} />
      </div>
    );
  }

  const availability = checkEventAvailability(evento, {
    moduleKey: 'quiz_cofre',
    slugProvided: Boolean(slug),
  });
  if (!availability.allowed) {
    return <EventUnavailableScreen evento={evento} availability={availability} />;
  }

  const eventSlug = evento?.slug ?? slug;
  const currentQuestion = perguntas[currentIdx];
  const progressPct =
    perguntas.length > 0
      ? Math.round(((currentIdx + (selectedOption !== null ? 1 : 0)) / perguntas.length) * 100)
      : 0;

  return (
    <div className="min-h-[100dvh] pb-28">
      <div className="mx-auto max-w-md px-5 pt-7">
        <header className="text-center">
          <p className="micro-label">
            DESAFIO DO CASAL · +{POINTS_PER_QUIZ_HIT} PTS POR ACERTO
          </p>
          <h1 className="font-editorial mt-2 text-3xl font-medium italic text-ink sm:text-4xl">
            Quanto você conhece {config.nomes_noivos}?
          </h1>
        </header>

        {perguntas.length === 0 ? (
          <div className="mt-7 rounded-3xl border border-hairline bg-card p-8 text-center shadow-editorial">
            <HelpCircle className="mx-auto h-7 w-7 text-olive" />
            <p className="font-editorial mt-3 text-2xl italic text-ink">
              Quiz em preparação
            </p>
            <p className="mt-1.5 text-sm text-warmgray">
              Os noivos ainda estão preparando as perguntas do quiz. Volte em breve!
            </p>
          </div>
        ) : existingResult && !started ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-7 rounded-3xl border border-hairline bg-card p-8 text-center shadow-editorial"
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-olive text-white">
              <Award className="h-6 w-6" />
            </div>
            <p className="micro-label mt-4">QUIZ JÁ RESPONDIDO</p>
            <h2 className="font-editorial mt-1 text-3xl font-medium italic text-ink">
              +{existingResult.pontos_ganhos} pontos no ranking!
            </h2>
            <p className="mt-2 text-sm text-warmgray">
              {existingResult.nome_convidado}, você acertou{' '}
              <strong className="text-ink">{existingResult.acertos}</strong> de{' '}
              {perguntas.length} perguntas.
            </p>

            {cartao && (
              <Link
                to={buildEventUrl(eventSlug, `/m/${cartao.codigo}`)}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-olive px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-white hover:bg-olive-hover"
              >
                Voltar às minhas missões
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </motion.div>
        ) : !started ? (
          <form
            onSubmit={handleStartQuiz}
            className="mt-7 rounded-3xl border border-hairline bg-card p-7 text-center shadow-editorial"
          >
            <p className="text-sm leading-relaxed text-warmgray">
              São <strong>{perguntas.length}</strong> perguntas rápidas. Cada resposta
              certa soma <strong>+{POINTS_PER_QUIZ_HIT} pontos</strong> na sua
              pontuação do Ranking Geral!
            </p>

            {cartao ? (
              <div className="mt-4 rounded-2xl border border-olive/30 bg-olive-soft/60 px-4 py-3 text-xs text-olive">
                Jogando como{' '}
                <strong>
                  {cartao.nome_convidado || `Agente Nº ${cartao.numero_agente}`}
                </strong>{' '}
                (Cartão {cartao.codigo})
              </div>
            ) : (
              <div className="mt-4 text-left">
                <label className="micro-label block">Seu nome</label>
                <input
                  type="text"
                  required
                  value={guestNameInput}
                  onChange={(e) => setGuestNameInput(e.target.value)}
                  placeholder="Digite seu nome para pontuar..."
                  className="mt-1.5 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-olive px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-olive-hover"
            >
              Começar Quiz
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        ) : finished ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mt-7 rounded-3xl border border-hairline bg-card p-8 text-center shadow-editorial"
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-olive text-white">
              <Award className="h-6 w-6" />
            </div>
            <p className="micro-label mt-4">RESULTADO FINAL</p>
            <p className="font-editorial mt-1 text-5xl font-medium text-ink">
              +{hits * POINTS_PER_QUIZ_HIT} pts
            </p>
            <p className="mt-2 text-sm text-warmgray">
              Você acertou <strong>{hits}</strong> de {perguntas.length} perguntas!
              Seus pontos já foram somados ao ranking do casamento.
            </p>

            {cartao && (
              <Link
                to={buildEventUrl(eventSlug, `/m/${cartao.codigo}`)}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-olive px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-white hover:bg-olive-hover"
              >
                Voltar às Missões &amp; Ranking
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </motion.div>
        ) : currentQuestion ? (
          <motion.div
            key={currentQuestion.id}
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            className="mt-6 rounded-3xl border border-hairline bg-card p-6 shadow-editorial"
          >
            <div className="flex items-center gap-3">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-hairline">
                <div
                  style={{ width: `${progressPct}%` }}
                  className="h-full rounded-full bg-olive transition-all duration-300"
                />
              </div>
              <span className="text-xs font-medium tabular-nums text-warmgray">
                {currentIdx + 1} / {perguntas.length}
              </span>
            </div>

            <h2 className="font-editorial mt-5 text-2xl font-medium leading-snug text-ink">
              {currentQuestion.pergunta}
            </h2>

            <div className="mt-5 space-y-2.5">
              {(currentQuestion.opcoes ?? []).map((opt, idx) => {
                const isSelected = selectedOption === idx;
                const isRight = idx === currentQuestion.indice_correta;
                const answered = selectedOption !== null;

                let btnCls =
                  'border-hairline bg-paper/55 text-ink hover:border-olive/50 hover:bg-white';
                if (answered) {
                  if (isRight) {
                    btnCls = 'border-olive bg-olive text-white';
                  } else if (isSelected && !isRight) {
                    btnCls = 'border-[#C97B63] bg-[#C97B63]/15 text-[#9B4C35]';
                  } else {
                    btnCls = 'border-hairline bg-paper/40 text-warmgray opacity-70';
                  }
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={answered || savingResult}
                    onClick={() => handleSelectOption(idx)}
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 text-left text-sm font-medium transition ${btnCls}`}
                  >
                    <span>{opt}</span>
                    {answered && isRight && <Check className="h-4 w-4 shrink-0" />}
                    {answered && isSelected && !isRight && (
                      <X className="h-4 w-4 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </motion.div>
        ) : null}
      </div>

      <GuestBottomNav slug={eventSlug} modulos={evento?.modulos_ativos} />
    </div>
  );
}
