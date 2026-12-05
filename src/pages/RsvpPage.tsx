import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  Check,
  Heart,
  Loader2,
  Search,
  X,
} from 'lucide-react';
import type {
  ConfiguracaoCasamento,
  Convidado,
  Evento,
  StatusRsvp,
} from '../types/database';
import { DEFAULT_CONFIG, supabase } from '../lib/supabase';
import {
  buildEventUrl,
  checkEventAvailability,
  resolveEventoAndConfig,
} from '../lib/eventoScope';
import { useEventTheme } from '../lib/eventThemes';
import { EventUnavailableScreen } from '../components/EventUnavailableScreen';

export function RsvpPage() {
  const { slug } = useParams<{ slug?: string }>();
  const [loading, setLoading] = useState(true);
  const [evento, setEvento] = useState<Evento | null>(null);
  useEventTheme(evento?.tema_cor);
  const [config, setConfig] = useState<ConfiguracaoCasamento>(DEFAULT_CONFIG);
  const [convidados, setConvidados] = useState<Convidado[]>([]);
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [restricoesEdit, setRestricoesEdit] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState('');

  const loadData = useCallback(async () => {
    try {
      const { evento: ev, config: cfg } = await resolveEventoAndConfig(slug);
      setEvento(ev);
      setConfig(cfg);

      let query = supabase
        .from('convidados')
        .select('*')
        .order('nome', { ascending: true });
      if (ev?.id) {
        query = query.eq('evento_id', ev.id);
      }

      const gRes = await query;
      const list = (gRes.data ?? []) as Convidado[];
      setConvidados(list);
      const initialRest: Record<string, string> = {};
      for (const g of list) initialRest[g.id] = g.restricoes_alimentares || '';
      setRestricoesEdit(initialRest);
    } catch (err) {
      console.error('Erro ao carregar RSVP:', err);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q.length < 2) return [];
    return convidados.filter(
      (g) =>
        g.nome.toLowerCase().includes(q) ||
        (g.familia || '').toLowerCase().includes(q)
    );
  }, [convidados, search]);

  async function handleConfirmRsvp(guest: Convidado, status: StatusRsvp) {
    setBusyId(guest.id);
    setFeedback('');
    const restricoes = (restricoesEdit[guest.id] ?? '').trim();

    try {
      const { error } = await supabase
        .from('convidados')
        .update({
          status_rsvp: status,
          restricoes_alimentares: restricoes,
        })
        .eq('id', guest.id);
      if (error) throw new Error(error.message);

      setConvidados((prev) =>
        prev.map((g) =>
          g.id === guest.id
            ? { ...g, status_rsvp: status, restricoes_alimentares: restricoes }
            : g
        )
      );

      if (status === 'Confirmado') {
        confetti({
          particleCount: 55,
          spread: 65,
          origin: { y: 0.4 },
          colors: ['#B86B77', '#D99BA5', '#F7E8EB', '#D4AF37'],
        });
        setFeedback(`Presença de ${guest.nome} confirmada com sucesso!`);
      } else {
        setFeedback(`Resposta de ${guest.nome} registrada.`);
      }
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : 'Erro ao atualizar RSVP.'
      );
    } finally {
      setBusyId(null);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center px-6 text-center">
        <Loader2 className="h-7 w-7 animate-spin text-olive" />
        <p className="font-editorial mt-3 text-xl italic text-warmgray">
          Carregando lista de confirmação...
        </p>
      </div>
    );
  }

  const availability = checkEventAvailability(evento, {
    moduleKey: 'convidados_mesas',
    slugProvided: Boolean(slug),
  });
  if (!availability.allowed) {
    return <EventUnavailableScreen evento={evento} availability={availability} />;
  }

  return (
    <div className="min-h-[100dvh] px-5 py-8 sm:py-12">
      <div className="mx-auto max-w-lg">
        <Link
          to={buildEventUrl(evento?.slug ?? slug, '')}
          className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-card px-3.5 py-1.5 text-xs font-medium text-warmgray hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Início
        </Link>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-5 rounded-3xl border border-hairline bg-card p-6 text-center shadow-editorial sm:p-8"
        >
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-olive-soft text-olive">
            <Heart className="h-5 w-5" />
          </div>
          <p className="micro-label">
            CONFIRMAÇÃO DE PRESENÇA · {config.nomes_noivos.toUpperCase()}
          </p>
          <h1 className="font-editorial mt-2 text-4xl font-medium italic text-ink">
            Confirme seu RSVP
          </h1>
          <p className="mt-2 text-sm text-warmgray">
            Digite seu nome ou sobrenome da família abaixo para confirmar sua
            presença e informar restrições alimentares.
          </p>

          <div className="relative mt-6">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-warmgray" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Digite pelo menos 2 letras do seu nome..."
              className="w-full rounded-2xl border border-hairline bg-paper/70 py-3.5 pl-11 pr-4 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
            />
          </div>

          {feedback && (
            <div className="mt-4 rounded-2xl border border-olive/30 bg-olive-soft px-4 py-2.5 text-xs font-semibold text-olive">
              {feedback}
            </div>
          )}

          <div className="mt-5 space-y-3 text-left">
            {search.trim().length >= 2 && matches.length === 0 ? (
              <p className="rounded-2xl border border-hairline bg-paper/55 p-5 text-center text-sm text-warmgray">
                Nenhum convidado encontrado com &ldquo;{search}&rdquo;. Confira a grafia ou
                fale com o cerimonial.
              </p>
            ) : (
              matches.map((g) => {
                const isConfirmed = g.status_rsvp === 'Confirmado';
                const isDeclined = g.status_rsvp === 'Recusado';

                return (
                  <div
                    key={g.id}
                    className="rounded-2xl border border-hairline bg-paper/45 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-base font-semibold text-ink">{g.nome}</p>
                        {g.familia && (
                          <p className="text-xs text-warmgray">{g.familia}</p>
                        )}
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          isConfirmed
                            ? 'bg-olive-soft text-olive'
                            : isDeclined
                              ? 'bg-red-50 text-red-700'
                              : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {g.status_rsvp}
                      </span>
                    </div>

                    <div className="mt-3">
                      <label className="micro-label block">
                        Restrições alimentares (opcional)
                      </label>
                      <input
                        type="text"
                        value={restricoesEdit[g.id] ?? ''}
                        onChange={(e) =>
                          setRestricoesEdit((prev) => ({
                            ...prev,
                            [g.id]: e.target.value,
                          }))
                        }
                        placeholder="Ex.: Sem glúten, vegano, alergia..."
                        className="mt-1 w-full rounded-xl border border-hairline bg-white px-3 py-2 text-xs text-ink focus:border-olive focus:outline-none"
                      />
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={busyId === g.id}
                        onClick={() => handleConfirmRsvp(g, 'Confirmado')}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition ${
                          isConfirmed
                            ? 'bg-olive text-white'
                            : 'border border-olive/40 bg-olive-soft text-olive hover:bg-olive hover:text-white'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                        Vou com certeza
                      </button>

                      <button
                        type="button"
                        disabled={busyId === g.id}
                        onClick={() => handleConfirmRsvp(g, 'Recusado')}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition ${
                          isDeclined
                            ? 'bg-red-600 text-white'
                            : 'border border-hairline bg-white text-warmgray hover:border-red-200 hover:text-red-700'
                        }`}
                      >
                        <X className="h-3.5 w-3.5" />
                        Não poderei ir
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
