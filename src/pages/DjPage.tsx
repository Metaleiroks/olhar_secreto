import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { saveAs } from 'file-saver';
import {
  ArrowLeft,
  Ban,
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  Lock,
  LogOut,
  Music,
  RefreshCw,
} from 'lucide-react';
import type {
  Assistente,
  ConfiguracaoCasamento,
  Evento,
  PedidoMusica,
} from '../types/database';
import { DEFAULT_CONFIG, supabase } from '../lib/supabase';
import {
  buildEventUrl,
  checkEventAvailability,
  resolveEventoAndConfig,
} from '../lib/eventoScope';
import { useEventTheme } from '../lib/eventThemes';
import { EventUnavailableScreen } from '../components/EventUnavailableScreen';

const DJ_AUTH_KEY = 'missao_casamento_dj_ok';
const ADMIN_ROLE_KEY = 'missao_casamento_admin_role';
const ADMIN_EVENT_ID_KEY = 'missao_casamento_selected_evento_id';
const ADMIN_ASSISTANT_ID_KEY = 'missao_casamento_assistant_id';

type DjFilter = 'fila' | 'tocadas' | 'bloqueadas' | 'todas';

export function DjPage() {
  const { slug } = useParams<{ slug?: string }>();
  const [loading, setLoading] = useState(true);
  const [evento, setEvento] = useState<Evento | null>(null);
  useEventTheme(evento?.tema_cor);
  const [config, setConfig] = useState<ConfiguracaoCasamento>(DEFAULT_CONFIG);
  const [assistentes, setAssistentes] = useState<Assistente[]>([]);
  const [songs, setSongs] = useState<PedidoMusica[]>([]);

  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [filter, setFilter] = useState<DjFilter>('fila');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const { evento: ev, config: cfg } = await resolveEventoAndConfig(slug);
      setEvento(ev);
      setConfig(cfg);

      let songsQ = supabase
        .from('pedidos_musica')
        .select('*')
        .order('votos', { ascending: false })
        .order('criado_em', { ascending: true });
      if (ev?.id) {
        songsQ = songsQ.eq('evento_id', ev.id);
      }

      const [res, aRes] = await Promise.all([
        songsQ,
        supabase.from('assistentes').select('*').eq('ativo', true),
      ]);
      setSongs((res.data ?? []) as PedidoMusica[]);
      const activeAssistants = (aRes.data ?? []) as Assistente[];
      setAssistentes(activeAssistants);

      const scopeKey = ev?.id ? `${DJ_AUTH_KEY}_${ev.id}` : DJ_AUTH_KEY;
      const savedRole = sessionStorage.getItem(ADMIN_ROLE_KEY);
      const savedEventoId = sessionStorage.getItem(ADMIN_EVENT_ID_KEY);
      const savedAssistantId = sessionStorage.getItem(ADMIN_ASSISTANT_ID_KEY);

      if (sessionStorage.getItem(scopeKey) === '1' || savedRole === 'cerimonialista') {
        setUnlocked(true);
      } else if (savedRole === 'noivos' && (!ev?.id || savedEventoId === ev.id)) {
        setUnlocked(true);
      } else if (savedRole === 'assistente' && savedAssistantId) {
        const assistant = activeAssistants.find((a) => a.id === savedAssistantId);
        if (assistant?.permissoes?.includes('dj')) {
          setUnlocked(true);
        }
      }
    } catch (err) {
      console.error('Erro ao carregar fila do DJ:', err);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadData();
    const timer = window.setInterval(loadData, 20_000);
    return () => window.clearInterval(timer);
  }, [loadData]);

  function handlePinSubmit(e: FormEvent) {
    e.preventDefault();
    const entered = pinInput.trim();
    const evDj = (evento?.pin_dj || '').trim();
    const evNoivos = (evento?.pin_noivos || '').trim();
    const evCerim = (evento?.pin_cerimonialista || '').trim();
    const allowedPins = [
      evDj || (config.pin_dj || '').trim(),
      evNoivos || (config.pin_admin || '').trim(),
      (config.pin_assessoria || '9999').trim(),
    ];
    const cerimonialPerm = config.permissoes_equipe?.cerimonialista ?? [];
    if (cerimonialPerm.includes('dj') && (evCerim || config.pin_cerimonialista)) {
      allowedPins.push((evCerim || config.pin_cerimonialista || '').trim());
    }
    for (const a of assistentes) {
      if (a.ativo && a.pin && a.permissoes?.includes('dj')) {
        allowedPins.push(a.pin.trim());
      }
    }

    if (entered && allowedPins.filter(Boolean).includes(entered)) {
      const scopeKey = evento?.id ? `${DJ_AUTH_KEY}_${evento.id}` : DJ_AUTH_KEY;
      sessionStorage.setItem(scopeKey, '1');
      setUnlocked(true);
      setPinError('');
      setPinInput('');
    } else {
      setPinError('PIN do DJ incorreto.');
    }
  }

  async function handleUpdateStatus(song: PedidoMusica, nextStatus: string) {
    setBusyId(song.id);
    setSongs((prev) =>
      prev.map((s) => (s.id === song.id ? { ...s, status: nextStatus } : s))
    );
    try {
      const { error } = await supabase
        .from('pedidos_musica')
        .update({ status: nextStatus })
        .eq('id', song.id);
      if (error) throw error;
    } catch {
      await loadData();
    } finally {
      setBusyId(null);
    }
  }

  function handleExport(format: 'txt' | 'csv') {
    const approved = [...songs]
      .filter((s) => s.status !== 'bloqueada')
      .sort((a, b) => (b.votos || 0) - (a.votos || 0));

    if (format === 'txt') {
      const lines = [
        `FILA DO DJ — ${config.nomes_noivos}`,
        `Total: ${approved.length} músicas`,
        '==================================================',
        '',
        ...approved.map(
          (s, idx) =>
            `${String(idx + 1).padStart(2, '0')}. ${s.titulo_musica} — ${s.artista} (${s.votos} votos | ${s.status === 'tocada' ? 'JÁ TOCADA' : 'NA FILA'})`
        ),
      ];
      saveAs(
        new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' }),
        'fila-dj-casamento.txt'
      );
    } else {
      const esc = (v: string) => `"${(v || '').replace(/"/g, '""')}"`;
      const rows = [
        'Posicao,Musica,Artista,Votos,Status,Convidado',
        ...approved.map((s, idx) =>
          [
            idx + 1,
            esc(s.titulo_musica),
            esc(s.artista),
            s.votos || 0,
            esc(s.status),
            esc(s.nome_convidado),
          ].join(',')
        ),
      ];
      saveAs(
        new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8' }),
        'fila-dj-casamento.csv'
      );
    }
  }

  const filteredSongs = useMemo(() => {
    const sorted = [...songs].sort((a, b) => (b.votos || 0) - (a.votos || 0));
    if (filter === 'fila') {
      return sorted.filter((s) => s.status !== 'bloqueada' && s.status !== 'tocada');
    }
    if (filter === 'tocadas') {
      return sorted.filter((s) => s.status === 'tocada');
    }
    if (filter === 'bloqueadas') {
      return sorted.filter((s) => s.status === 'bloqueada');
    }
    return sorted;
  }, [songs, filter]);

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center px-6 text-center">
        <Loader2 className="h-7 w-7 animate-spin text-olive" />
        <p className="font-editorial mt-3 text-xl italic text-warmgray">
          Carregando cabine do DJ...
        </p>
      </div>
    );
  }

  if (!unlocked) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center px-5 py-10">
        <div className="w-full max-w-sm rounded-3xl border border-hairline bg-card p-8 text-center shadow-editorial">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-olive-soft text-olive">
            <Lock className="h-5 w-5" />
          </div>
          <p className="micro-label">CABINE DO DJ</p>
          <h1 className="font-editorial mt-2 text-3xl font-medium italic text-ink">
            Fila Musical Ao Vivo
          </h1>
          <p className="mt-2 text-sm text-warmgray">
            Digite o PIN do DJ para ver os pedidos mais votados pelos convidados.
          </p>

          <form onSubmit={handlePinSubmit} className="mt-6 space-y-3">
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                if (pinError) setPinError('');
              }}
              placeholder="PIN do DJ"
              className="w-full rounded-2xl border border-hairline bg-paper/70 px-4 py-3.5 text-center text-base font-semibold tracking-[0.28em] text-ink focus:border-olive focus:bg-white focus:outline-none"
            />
            {pinError && (
              <p className="text-xs font-medium text-red-700">{pinError}</p>
            )}
            <button
              type="submit"
              className="w-full rounded-2xl bg-olive px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-white transition hover:bg-olive-hover"
            >
              Entrar no Painel DJ
            </button>
          </form>

          <Link
            to={buildEventUrl(evento?.slug ?? slug, '')}
            className="mt-5 inline-flex items-center gap-1.5 text-xs text-warmgray hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Início
          </Link>
        </div>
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
    <div className="min-h-[100dvh] pb-14">
      <header className="border-b border-hairline bg-card/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div>
            <p className="micro-label">PAINEL EXCLUSIVO DO DJ</p>
            <h1 className="font-editorial text-2xl font-medium italic text-ink">
              {config.nomes_noivos} · Pista de Dança
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadData}
              title="Atualizar fila"
              className="inline-flex items-center gap-1 rounded-full border border-hairline bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:border-olive/50"
            >
              <RefreshCw className="h-3.5 w-3.5 text-olive" />
              Atualizar
            </button>
            <button
              type="button"
              onClick={() => handleExport('txt')}
              className="inline-flex items-center gap-1 rounded-full border border-hairline bg-paper px-3 py-1.5 text-xs font-medium text-ink"
            >
              <Download className="h-3.5 w-3.5 text-olive" />
              .TXT
            </button>
            <button
              type="button"
              onClick={() => handleExport('csv')}
              className="inline-flex items-center gap-1 rounded-full bg-olive px-3 py-1.5 text-xs font-semibold text-white"
            >
              <Download className="h-3.5 w-3.5" />
              .CSV
            </button>
            <button
              type="button"
              onClick={() => {
                const scopeKey = evento?.id ? `${DJ_AUTH_KEY}_${evento.id}` : DJ_AUTH_KEY;
                sessionStorage.removeItem(scopeKey);
                setUnlocked(false);
              }}
              className="inline-flex items-center gap-1 rounded-full border border-hairline bg-white px-3 py-1.5 text-xs font-medium text-warmgray hover:text-red-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sair
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-5 px-4 pt-5">
        {/* Filtros */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'fila', label: 'Aprovadas / Fila' },
              { id: 'tocadas', label: 'Já Tocadas' },
              { id: 'bloqueadas', label: 'Bloqueadas' },
              { id: 'todas', label: 'Todas' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                filter === f.id
                  ? 'bg-olive text-white shadow-sm'
                  : 'border border-hairline bg-card text-warmgray hover:text-ink'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {filteredSongs.length === 0 ? (
          <div className="rounded-3xl border border-hairline bg-card p-10 text-center shadow-editorial">
            <Music className="mx-auto h-7 w-7 text-olive" />
            <p className="font-editorial mt-3 text-2xl italic text-ink">
              Nenhuma música neste filtro
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {filteredSongs.map((song, idx) => {
              const isTocada = song.status === 'tocada';
              const isBlocked = song.status === 'bloqueada';
              const spotifySearchUrl = `https://open.spotify.com/search/${encodeURIComponent(
                `${song.titulo_musica} ${song.artista}`
              )}`;

              return (
                <li
                  key={song.id}
                  className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 shadow-editorial sm:flex-row sm:items-center ${
                    isTocada
                      ? 'border-olive/35 bg-olive-soft/45'
                      : isBlocked
                        ? 'border-red-200 bg-red-50/45'
                        : 'border-hairline bg-card'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span className="font-editorial w-7 shrink-0 text-2xl text-olive">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <p
                        className={`truncate text-base font-semibold ${
                          isBlocked ? 'text-warmgray line-through' : 'text-ink'
                        }`}
                      >
                        {song.titulo_musica}
                      </p>
                      <p className="truncate text-xs text-warmgray">
                        <strong className="text-ink">{song.artista}</strong> ·{' '}
                        <span className="font-semibold text-olive">
                          {song.votos || 0} votos
                        </span>{' '}
                        · pedido por {song.nome_convidado}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                    {/* Botão verde Abrir no Spotify */}
                    <a
                      href={spotifySearchUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#1DB954] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#1AA34A]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Abrir no Spotify
                    </a>

                    <button
                      type="button"
                      disabled={busyId === song.id}
                      onClick={() =>
                        handleUpdateStatus(
                          song,
                          isTocada ? 'aprovada' : 'tocada'
                        )
                      }
                      className={`inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                        isTocada
                          ? 'bg-olive text-white'
                          : 'border border-hairline bg-paper text-ink hover:border-olive/50'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {isTocada ? 'Tocada ✓' : 'Já tocada'}
                    </button>

                    <button
                      type="button"
                      disabled={busyId === song.id}
                      onClick={() =>
                        handleUpdateStatus(
                          song,
                          isBlocked ? 'aprovada' : 'bloqueada'
                        )
                      }
                      className={`inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                        isBlocked
                          ? 'bg-olive-soft text-olive'
                          : 'border border-red-200 bg-red-50/70 text-red-700 hover:bg-red-100'
                      }`}
                    >
                      {isBlocked ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          Liberar
                        </>
                      ) : (
                        <>
                          <Ban className="h-3.5 w-3.5" />
                          Bloquear
                        </>
                      )}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </div>
  );
}
