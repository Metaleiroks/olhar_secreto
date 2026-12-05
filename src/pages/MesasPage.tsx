import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Armchair,
  ArrowLeft,
  Check,
  Loader2,
  Lock,
  Search,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  Assistente,
  ConfiguracaoCasamento,
  Convidado,
  Evento,
  Mesa,
} from '../types/database';
import { DEFAULT_CONFIG, supabase } from '../lib/supabase';
import {
  buildEventUrl,
  checkEventAvailability,
  resolveEventoAndConfig,
} from '../lib/eventoScope';
import { useEventTheme } from '../lib/eventThemes';
import { EventUnavailableScreen } from '../components/EventUnavailableScreen';

const ADMIN_ROLE_KEY = 'missao_casamento_admin_role';
const ADMIN_EVENT_ID_KEY = 'missao_casamento_selected_evento_id';
const ADMIN_ASSISTANT_ID_KEY = 'missao_casamento_assistant_id';
const RECEPCAO_AUTH_KEY = 'missao_casamento_recepcao_ok';

export function MesasPage() {
  const { slug } = useParams<{ slug?: string }>();
  const [loading, setLoading] = useState(true);
  const [evento, setEvento] = useState<Evento | null>(null);
  useEventTheme(evento?.tema_cor);
  const [config, setConfig] = useState<ConfiguracaoCasamento>(DEFAULT_CONFIG);
  const [assistentes, setAssistentes] = useState<Assistente[]>([]);
  const [convidados, setConvidados] = useState<Convidado[]>([]);
  const [mesas, setMesas] = useState<Mesa[]>([]);
  const [search, setSearch] = useState('');

  const [receptionMode, setReceptionMode] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const { evento: ev, config: cfg } = await resolveEventoAndConfig(slug);
      setEvento(ev);
      setConfig(cfg);

      let gQ = supabase.from('convidados').select('*').order('nome', { ascending: true });
      let mQ = supabase.from('mesas').select('*').order('nome', { ascending: true });
      if (ev?.id) {
        gQ = gQ.eq('evento_id', ev.id);
        mQ = mQ.eq('evento_id', ev.id);
      }

      const [gRes, mRes, aRes] = await Promise.all([
        gQ,
        mQ,
        supabase.from('assistentes').select('*').eq('ativo', true),
      ]);
      setConvidados((gRes.data ?? []) as Convidado[]);
      setMesas((mRes.data ?? []) as Mesa[]);
      const activeAssistants = (aRes.data ?? []) as Assistente[];
      setAssistentes(activeAssistants);

      const scopeKey = ev?.id ? `${RECEPCAO_AUTH_KEY}_${ev.id}` : RECEPCAO_AUTH_KEY;
      const savedRole = sessionStorage.getItem(ADMIN_ROLE_KEY);
      const savedEventoId = sessionStorage.getItem(ADMIN_EVENT_ID_KEY);
      const savedAssistantId = sessionStorage.getItem(ADMIN_ASSISTANT_ID_KEY);

      if (sessionStorage.getItem(scopeKey) === '1' || savedRole === 'cerimonialista') {
        setReceptionMode(true);
      } else if (savedRole === 'noivos' && (!ev?.id || savedEventoId === ev.id)) {
        setReceptionMode(true);
      } else if (savedRole === 'assistente' && savedAssistantId) {
        const assistant = activeAssistants.find((a) => a.id === savedAssistantId);
        if (assistant?.permissoes?.includes('recepcao')) {
          setReceptionMode(true);
        }
      }
    } catch (err) {
      console.error('Erro ao carregar mesas:', err);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const mesaMap = useMemo(() => {
    const map = new Map<string, Mesa>();
    for (const m of mesas) map.set(m.id, m);
    return map;
  }, [mesas]);

  const expectedGuests = useMemo(
    () => convidados.filter((g) => g.status_rsvp !== 'Recusado'),
    [convidados]
  );

  const presenceStats = useMemo(() => {
    const total = expectedGuests.length;
    const presentes = expectedGuests.filter(
      (g) => g.chegou || g.status_presenca === 'Presente'
    ).length;
    const pct = total > 0 ? Math.round((presentes / total) * 100) : 0;
    return { total, presentes, pct };
  }, [expectedGuests]);

  const filteredGuests = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q && !receptionMode) return [];
    return expectedGuests.filter((g) => {
      if (!q) return true;
      const mesaName = g.mesa_id ? mesaMap.get(g.mesa_id)?.nome || '' : '';
      return (
        g.nome.toLowerCase().includes(q) ||
        (g.familia || '').toLowerCase().includes(q) ||
        mesaName.toLowerCase().includes(q)
      );
    });
  }, [expectedGuests, search, receptionMode, mesaMap]);

  function handleUnlockReception(e: FormEvent) {
    e.preventDefault();
    const entered = pinInput.trim();
    const allowed = [
      (evento?.pin_noivos || config.pin_admin || '').trim(),
      (evento?.pin_cerimonialista || config.pin_cerimonialista || '').trim(),
      (evento?.pin_recepcao || config.pin_recepcao || '').trim(),
      (config.pin_assessoria || '9999').trim(),
      ...assistentes
        .filter((a) => a.ativo && a.pin && a.permissoes?.includes('recepcao'))
        .map((a) => a.pin.trim()),
    ].filter(Boolean);

    if (allowed.includes(entered)) {
      const scopeKey = evento?.id ? `${RECEPCAO_AUTH_KEY}_${evento.id}` : RECEPCAO_AUTH_KEY;
      sessionStorage.setItem(scopeKey, '1');
      setReceptionMode(true);
      setShowPinModal(false);
      setPinInput('');
      setPinError('');
    } else {
      setPinError('PIN inválido.');
    }
  }

  async function handleToggleCheckin(guest: Convidado) {
    setBusyId(guest.id);
    const nextChegou = !(guest.chegou || guest.status_presenca === 'Presente');
    const nextStatus = nextChegou ? 'Presente' : 'Pendente';
    const nextTime = nextChegou ? new Date().toISOString() : null;

    setConvidados((prev) =>
      prev.map((g) =>
        g.id === guest.id
          ? {
              ...g,
              chegou: nextChegou,
              status_presenca: nextStatus,
              horario_checkin: nextTime,
            }
          : g
      )
    );

    try {
      const { error } = await supabase
        .from('convidados')
        .update({
          chegou: nextChegou,
          status_presenca: nextStatus,
          horario_checkin: nextTime,
        })
        .eq('id', guest.id);
      if (error) throw error;
    } catch {
      await loadData();
    } finally {
      setBusyId(null);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center px-6 text-center">
        <Loader2 className="h-7 w-7 animate-spin text-olive" />
        <p className="font-editorial mt-3 text-xl italic text-warmgray">
          Carregando mapa de mesas...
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
    <div className="min-h-[100dvh] pb-14">
      <div className="mx-auto max-w-2xl px-5 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            to={buildEventUrl(evento?.slug ?? slug, '')}
            className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-card px-3.5 py-1.5 text-xs font-medium text-warmgray hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Início
          </Link>

          {receptionMode ? (
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-olive-soft px-3 py-1 text-[11px] font-semibold text-olive">
                Modo Recepção Ativo
              </span>
              <button
                type="button"
                onClick={() => {
                  const scopeKey = evento?.id
                    ? `${RECEPCAO_AUTH_KEY}_${evento.id}`
                    : RECEPCAO_AUTH_KEY;
                  sessionStorage.removeItem(scopeKey);
                  setReceptionMode(false);
                }}
                className="text-xs text-warmgray underline hover:text-ink"
              >
                Ocultar
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowPinModal(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-card px-3.5 py-1.5 text-xs font-medium text-ink transition hover:border-olive/50"
            >
              <Lock className="h-3.5 w-3.5 text-olive" />
              Recepção / Cerimonialista
            </button>
          )}
        </div>

        <header className="mt-6 text-center">
          <p className="micro-label">
            LOCALIZADOR DE ASSENTOS · {config.nomes_noivos.toUpperCase()}
          </p>
          <h1 className="font-editorial mt-2 text-4xl font-medium italic text-ink">
            Encontre sua Mesa
          </h1>
          <p className="mt-1.5 text-sm text-warmgray">
            Digite seu nome para ver em qual mesa você está sentado.
          </p>
        </header>

        {/* Contador ao vivo no Modo Recepção */}
        {receptionMode && (
          <div className="mt-5 rounded-2xl border border-olive/35 bg-olive-soft/75 px-5 py-3.5 text-center shadow-sm">
            <p className="text-sm font-semibold text-olive">
              {presenceStats.presentes} de {presenceStats.total} convidados
              presentes ({presenceStats.pct}%)
            </p>
          </div>
        )}

        {/* Barra de busca */}
        <div className="relative mt-5">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-warmgray" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Digite seu nome ou sobrenome..."
            className="w-full rounded-2xl border border-hairline bg-card py-3.5 pl-11 pr-4 text-sm text-ink shadow-editorial focus:border-olive focus:outline-none"
          />
        </div>

        {/* Resultados */}
        <section className="mt-5 space-y-3">
          {!search.trim() && !receptionMode ? (
            <div className="rounded-3xl border border-hairline bg-card p-8 text-center shadow-editorial">
              <Armchair className="mx-auto h-7 w-7 text-olive" strokeWidth={1.6} />
              <p className="font-editorial mt-2 text-2xl italic text-ink">
                Bem-vindo à nossa festa!
              </p>
              <p className="mt-1 text-sm text-warmgray">
                Pesquise pelo seu nome acima para localizar rapidamente a sua mesa.
              </p>
            </div>
          ) : filteredGuests.length === 0 ? (
            <p className="rounded-2xl border border-hairline bg-card p-6 text-center text-sm text-warmgray">
              Nenhum convidado encontrado com esse nome.
            </p>
          ) : (
            filteredGuests.map((guest) => {
              const mesa = guest.mesa_id ? mesaMap.get(guest.mesa_id) : null;
              const isPresente =
                guest.chegou || guest.status_presenca === 'Presente';

              return (
                <div
                  key={guest.id}
                  className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 shadow-editorial sm:flex-row sm:items-center ${
                    isPresente && receptionMode
                      ? 'border-olive/45 bg-olive-soft/45'
                      : 'border-hairline bg-card'
                  }`}
                >
                  <div>
                    <p className="text-base font-semibold text-ink">
                      {guest.nome}
                    </p>
                    <p className="mt-0.5 text-sm font-medium text-olive">
                      {mesa ? mesa.nome : 'Mesa a confirmar com a recepção'}
                    </p>
                    {guest.familia && (
                      <p className="text-xs text-warmgray">{guest.familia}</p>
                    )}
                  </div>

                  {receptionMode && (
                    <button
                      type="button"
                      disabled={busyId === guest.id}
                      onClick={() => handleToggleCheckin(guest)}
                      className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
                        isPresente
                          ? 'bg-olive text-white shadow-sm'
                          : 'border border-olive/45 bg-olive-soft text-olive hover:bg-olive hover:text-white'
                      }`}
                    >
                      {isPresente ? (
                        <>
                          <Check className="h-4 w-4" />
                          Presente ✓
                        </>
                      ) : (
                        <>
                          <UserCheck className="h-4 w-4" />
                          Check-in / Chegou
                        </>
                      )}
                    </button>
                  )}
                </div>
              );
            })
          )}
        </section>
      </div>

      {/* Modal PIN Recepção / Cerimonialista */}
      {showPinModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleUnlockReception}
            className="w-full max-w-xs rounded-3xl border border-hairline bg-card p-6 text-center shadow-editorial-lg"
          >
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowPinModal(false)}
                className="text-warmgray hover:text-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="micro-label">ACESSO DA EQUIPE</p>
            <h2 className="font-editorial mt-1 text-2xl font-medium italic text-ink">
              Modo Recepção
            </h2>
            <p className="mt-1 text-xs text-warmgray">
              Informe o PIN dos Noivos, Cerimonialista ou Recepção.
            </p>
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="PIN"
              className="mt-4 w-full rounded-xl border border-hairline bg-paper px-3 py-2.5 text-center tracking-widest focus:border-olive focus:outline-none"
            />
            {pinError && (
              <p className="mt-1.5 text-xs text-red-700">{pinError}</p>
            )}
            <button
              type="submit"
              className="mt-4 w-full rounded-xl bg-olive py-2.5 text-xs font-semibold uppercase tracking-wider text-white"
            >
              Liberar Check-in
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
