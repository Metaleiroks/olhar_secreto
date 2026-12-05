import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Check, Loader2, Music, Plus, ThumbsUp } from 'lucide-react';
import type { ConfiguracaoCasamento, Evento, PedidoMusica } from '../types/database';
import { DEFAULT_CONFIG, supabase } from '../lib/supabase';
import { checkEventAvailability, resolveEventoAndConfig } from '../lib/eventoScope';
import { useEventTheme } from '../lib/eventThemes';
import { GuestBottomNav } from '../components/GuestBottomNav';
import { EventUnavailableScreen } from '../components/EventUnavailableScreen';

const VOTED_STORAGE_KEY = 'missao_casamento_votos_dj';

function readVotedIds(): Set<string> {
  try {
    const raw = localStorage.getItem(VOTED_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

export function MusicaPage() {
  const { slug } = useParams<{ slug?: string }>();
  const [loading, setLoading] = useState(true);
  const [evento, setEvento] = useState<Evento | null>(null);
  useEventTheme(evento?.tema_cor);
  const [config, setConfig] = useState<ConfiguracaoCasamento>(DEFAULT_CONFIG);
  const [songs, setSongs] = useState<PedidoMusica[]>([]);
  const [votedIds, setVotedIds] = useState<Set<string>>(readVotedIds);
  const [votingId, setVotingId] = useState<string | null>(null);

  const [tituloMusica, setTituloMusica] = useState('');
  const [artista, setArtista] = useState('');
  const [nomeConvidado, setNomeConvidado] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');

  const loadData = useCallback(async () => {
    try {
      const { evento: ev, config: cfg } = await resolveEventoAndConfig(slug);
      setEvento(ev);
      setConfig(cfg);

      let query = supabase
        .from('pedidos_musica')
        .select('*')
        .neq('status', 'bloqueada')
        .order('votos', { ascending: false })
        .order('criado_em', { ascending: true });
      if (ev?.id) {
        query = query.eq('evento_id', ev.id);
      }

      const res = await query;
      setSongs((res.data ?? []) as PedidoMusica[]);
    } catch (err) {
      console.error('Erro ao carregar pedidos de música:', err);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSuggestSong(e: FormEvent) {
    e.preventDefault();
    const cleanTitle = tituloMusica.trim();
    const cleanArtist = artista.trim();
    const cleanGuest = nomeConvidado.trim() || 'Convidado';
    if (!cleanTitle || !cleanArtist) return;

    setSubmitting(true);
    setFeedback('');
    try {
      const { data, error } = await supabase
        .from('pedidos_musica')
        .insert({
          titulo_musica: cleanTitle,
          artista: cleanArtist,
          nome_convidado: cleanGuest,
          votos: 1,
          status: 'aprovada',
          evento_id: evento?.id ?? null,
        })
        .select()
        .single();

      if (error) throw new Error(error.message);

      if (data) {
        const nextVoted = new Set(votedIds);
        nextVoted.add(data.id);
        setVotedIds(nextVoted);
        localStorage.setItem(VOTED_STORAGE_KEY, JSON.stringify(Array.from(nextVoted)));
      }

      setTituloMusica('');
      setArtista('');
      setFeedback('Música enviada para a fila do DJ!');
      await loadData();
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : 'Erro ao enviar pedido de música.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVote(song: PedidoMusica) {
    if (votingId === song.id) return;
    setVotingId(song.id);

    const alreadyVoted = votedIds.has(song.id);
    const nextVotes = Math.max(0, (song.votos || 0) + (alreadyVoted ? -1 : 1));
    const nextVoted = new Set(votedIds);
    if (alreadyVoted) nextVoted.delete(song.id);
    else nextVoted.add(song.id);

    setVotedIds(nextVoted);
    localStorage.setItem(VOTED_STORAGE_KEY, JSON.stringify(Array.from(nextVoted)));
    setSongs((prev) =>
      prev
        .map((s) => (s.id === song.id ? { ...s, votos: nextVotes } : s))
        .sort((a, b) => (b.votos || 0) - (a.votos || 0))
    );

    try {
      const { error } = await supabase
        .from('pedidos_musica')
        .update({ votos: nextVotes })
        .eq('id', song.id);
      if (error) throw error;
    } catch (err) {
      console.error('Erro ao votar na música:', err);
    } finally {
      setVotingId(null);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center px-6 text-center">
        <Loader2 className="h-7 w-7 animate-spin text-olive" />
        <p className="font-editorial mt-3 text-xl italic text-warmgray">
          Conectando à pista de dança...
        </p>
        <GuestBottomNav slug={evento?.slug ?? slug} modulos={evento?.modulos_ativos} />
      </div>
    );
  }

  const availability = checkEventAvailability(evento, {
    moduleKey: 'dj',
    slugProvided: Boolean(slug),
  });
  if (!availability.allowed) {
    return <EventUnavailableScreen evento={evento} availability={availability} />;
  }

  return (
    <div className="min-h-[100dvh] pb-28">
      <div className="mx-auto max-w-2xl px-5 pt-7">
        <header className="text-center">
          <p className="micro-label">
            PISTA DE DANÇA · {config.nomes_noivos.toUpperCase()}
          </p>
          <h1 className="font-editorial mt-2 text-4xl font-medium italic text-ink sm:text-5xl">
            Pedidos para o DJ
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-warmgray">
            Qual música não pode faltar na festa? Sugira novas faixas e dê +1 nas que
            você quer ouvir na pista!
          </p>
        </header>

        {/* Formulário sugerir música */}
        <form
          onSubmit={handleSuggestSong}
          className="mt-6 rounded-3xl border border-hairline bg-card p-6 shadow-editorial"
        >
          <p className="micro-label">SUGERIR MÚSICA</p>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              maxLength={80}
              value={tituloMusica}
              onChange={(e) => setTituloMusica(e.target.value)}
              placeholder="Nome da música (ex.: Evidências)"
              className="rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
            />
            <input
              type="text"
              required
              maxLength={80}
              value={artista}
              onChange={(e) => setArtista(e.target.value)}
              placeholder="Artista / Banda"
              className="rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
            />
            <input
              type="text"
              maxLength={50}
              value={nomeConvidado}
              onChange={(e) => setNomeConvidado(e.target.value)}
              placeholder="Seu nome (opcional)"
              className="rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none sm:col-span-2"
            />
          </div>

          {feedback && (
            <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-olive">
              <Check className="h-4 w-4" />
              {feedback}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || !tituloMusica.trim() || !artista.trim()}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-olive px-5 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-olive-hover disabled:opacity-55"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            Pedir ao DJ
          </button>
        </form>

        {/* Lista ranqueada por votos */}
        <section className="mt-6 rounded-3xl border border-hairline bg-card p-6 shadow-editorial">
          <div className="flex items-center justify-between border-b border-hairline pb-3">
            <div>
              <p className="micro-label">RANKING DA PISTA</p>
              <h2 className="font-editorial mt-0.5 text-2xl font-medium italic text-ink">
                Mais Pedidas ({songs.length})
              </h2>
            </div>
            <Music className="h-5 w-5 text-olive" strokeWidth={1.7} />
          </div>

          {songs.length === 0 ? (
            <p className="py-8 text-center text-sm text-warmgray">
              Nenhuma música pedida ainda. Quebra o gelo e sugira a primeira!
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-hairline">
              {songs.map((song, idx) => {
                const voted = votedIds.has(song.id);
                return (
                  <motion.li
                    key={song.id}
                    layout
                    className="flex items-center justify-between gap-3 py-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="font-editorial w-6 shrink-0 text-xl text-olive">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">
                          {song.titulo_musica}
                        </p>
                        <p className="truncate text-xs text-warmgray">
                          {song.artista}
                          {song.nome_convidado ? ` · por ${song.nome_convidado}` : ''}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleVote(song)}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                        voted
                          ? 'border-olive bg-olive text-white'
                          : 'border-hairline bg-paper text-ink hover:border-olive/50 hover:text-olive'
                      }`}
                    >
                      <ThumbsUp className="h-3.5 w-3.5" />
                      <span>+1</span>
                      <span className="ml-0.5 tabular-nums opacity-90">
                        ({song.votos || 0})
                      </span>
                    </button>
                  </motion.li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <GuestBottomNav slug={evento?.slug ?? slug} modulos={evento?.modulos_ativos} />
    </div>
  );
}
