import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Armchair,
  ArrowLeft,
  Check,
  Clock,
  Loader2,
  Lock,
  LogOut,
  Search,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import type {
  Assistente,
  ConfiguracaoCasamento,
  Convidado,
  Evento,
  Mesa,
  StatusPresenca,
} from '../types/database';
import { DEFAULT_CONFIG, supabase } from '../lib/supabase';
import {
  buildEventUrl,
  checkEventAvailability,
  resolveEventoAndConfig,
} from '../lib/eventoScope';
import { useEventTheme } from '../lib/eventThemes';
import { EventUnavailableScreen } from '../components/EventUnavailableScreen';

const RECEPCAO_AUTH_KEY = 'missao_casamento_recepcao_ok';
const ADMIN_ROLE_KEY = 'missao_casamento_admin_role';
const ADMIN_EVENT_ID_KEY = 'missao_casamento_selected_evento_id';
const ADMIN_ASSISTANT_ID_KEY = 'missao_casamento_assistant_id';

export function RecepcaoPage() {
  const { slug } = useParams<{ slug?: string }>();
  const [loading, setLoading] = useState(true);
  const [evento, setEvento] = useState<Evento | null>(null);
  useEventTheme(evento?.tema_cor);
  const [config, setConfig] = useState<ConfiguracaoCasamento>(DEFAULT_CONFIG);
  const [assistentes, setAssistentes] = useState<Assistente[]>([]);
  const [convidados, setConvidados] = useState<Convidado[]>([]);
  const [mesas, setMesas] = useState<Mesa[]>([]);

  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [viewMode, setViewMode] = useState<'nome' | 'mesa'>('nome');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'todos' | StatusPresenca>('todos');
  const [selectedMesaId, setSelectedMesaId] = useState<string | null>(null);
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
        setUnlocked(true);
      } else if (savedRole === 'noivos' && (!ev?.id || savedEventoId === ev.id)) {
        setUnlocked(true);
      } else if (savedRole === 'assistente' && savedAssistantId) {
        const assistant = activeAssistants.find((a) => a.id === savedAssistantId);
        if (assistant?.permissoes?.includes('recepcao')) {
          setUnlocked(true);
        }
      }
    } catch (err) {
      console.error('Erro ao carregar Recepção:', err);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadData();
    const timer = window.setInterval(loadData, 20_000);
    return () => window.clearInterval(timer);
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

  const stats = useMemo(() => {
    let presentes = 0;
    let faltas = 0;
    let pendentes = 0;
    for (const g of expectedGuests) {
      if (g.chegou || g.status_presenca === 'Presente') presentes += 1;
      else if (g.status_presenca === 'Faltou') faltas += 1;
      else pendentes += 1;
    }
    const total = expectedGuests.length;
    const pct = total > 0 ? Math.round((presentes / total) * 100) : 0;
    return { total, presentes, faltas, pendentes, pct };
  }, [expectedGuests]);

  const filteredByName = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expectedGuests.filter((g) => {
      const currentStatus: StatusPresenca =
        g.chegou || g.status_presenca === 'Presente'
          ? 'Presente'
          : g.status_presenca === 'Faltou'
            ? 'Faltou'
            : 'Pendente';
      if (statusFilter !== 'todos' && currentStatus !== statusFilter) return false;
      if (!q) return true;
      const mesaName = g.mesa_id ? mesaMap.get(g.mesa_id)?.nome || '' : '';
      return (
        g.nome.toLowerCase().includes(q) ||
        (g.familia || '').toLowerCase().includes(q) ||
        mesaName.toLowerCase().includes(q)
      );
    });
  }, [expectedGuests, search, statusFilter, mesaMap]);

  const guestsInSelectedMesa = useMemo(() => {
    if (!selectedMesaId) return [];
    if (selectedMesaId === 'sem_mesa') {
      return expectedGuests.filter((g) => !g.mesa_id);
    }
    return expectedGuests.filter((g) => g.mesa_id === selectedMesaId);
  }, [expectedGuests, selectedMesaId]);

  function handlePinSubmit(e: FormEvent) {
    e.preventDefault();
    const entered = pinInput.trim();
    const evRecepcao = (evento?.pin_recepcao || '').trim();
    const evNoivos = (evento?.pin_noivos || '').trim();
    const evCerim = (evento?.pin_cerimonialista || '').trim();
    const allowedPins = [
      evRecepcao || (config.pin_recepcao || '').trim(),
      evNoivos || (config.pin_admin || '').trim(),
      (config.pin_assessoria || '9999').trim(),
    ];
    const cerimonialPerm = config.permissoes_equipe?.cerimonialista ?? ['recepcao'];
    if (cerimonialPerm.includes('recepcao') && (evCerim || config.pin_cerimonialista)) {
      allowedPins.push((evCerim || config.pin_cerimonialista || '').trim());
    }
    for (const a of assistentes) {
      if (a.ativo && a.pin && a.permissoes?.includes('recepcao')) {
        allowedPins.push(a.pin.trim());
      }
    }

    if (entered && allowedPins.filter(Boolean).includes(entered)) {
      const scopeKey = evento?.id ? `${RECEPCAO_AUTH_KEY}_${evento.id}` : RECEPCAO_AUTH_KEY;
      sessionStorage.setItem(scopeKey, '1');
      setUnlocked(true);
      setPinError('');
      setPinInput('');
    } else {
      setPinError('PIN da Recepção incorreto.');
    }
  }

  async function handleSetPresence(guest: Convidado, status: StatusPresenca) {
    setBusyId(guest.id);
    const chegou = status === 'Presente';
    const horario = chegou ? new Date().toISOString() : null;

    // Atualização otimista
    setConvidados((prev) =>
      prev.map((g) =>
        g.id === guest.id
          ? { ...g, chegou, status_presenca: status, horario_checkin: horario }
          : g
      )
    );

    try {
      const { error } = await supabase
        .from('convidados')
        .update({
          chegou,
          status_presenca: status,
          horario_checkin: horario,
        })
        .eq('id', guest.id);
      if (error) throw error;
    } catch (err) {
      console.error('Erro ao atualizar presença:', err);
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
          Abrindo painel da Recepção...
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

  if (!unlocked) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center px-5 py-10">
        <div className="w-full max-w-sm rounded-3xl border border-hairline bg-card p-8 text-center shadow-editorial">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-olive-soft text-olive">
            <Lock className="h-5 w-5" />
          </div>
          <p className="micro-label">PAINEL DA RECEPÇÃO</p>
          <h1 className="font-editorial mt-2 text-3xl font-medium italic text-ink">
            Check-in de Convidados
          </h1>
          <p className="mt-2 text-sm text-warmgray">
            Digite o PIN da Recepção para acessar o controle de entrada.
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
              placeholder="PIN da Recepção"
              className="w-full rounded-2xl border border-hairline bg-paper/70 px-4 py-3.5 text-center text-base font-semibold tracking-[0.28em] text-ink focus:border-olive focus:bg-white focus:outline-none"
            />
            {pinError && (
              <p className="text-xs font-medium text-red-700">{pinError}</p>
            )}
            <button
              type="submit"
              className="w-full rounded-2xl bg-olive px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-white transition hover:bg-olive-hover"
            >
              Entrar na Recepção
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

  const renderGuestRow = (g: Convidado) => {
    const isPresente = g.chegou || g.status_presenca === 'Presente';
    const isFaltou = !isPresente && g.status_presenca === 'Faltou';
    const isPendente = !isPresente && !isFaltou;
    const mesaNome = g.mesa_id ? mesaMap.get(g.mesa_id)?.nome : null;

    return (
      <div
        key={g.id}
        className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 transition sm:flex-row sm:items-center ${
          isPresente
            ? 'border-olive/45 bg-olive-soft/45'
            : isFaltou
              ? 'border-red-200 bg-red-50/45'
              : 'border-hairline bg-card'
        }`}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-base font-semibold text-ink">{g.nome}</p>
            {g.familia && (
              <span className="rounded-full bg-paper px-2.5 py-0.5 text-[10px] font-medium text-warmgray">
                {g.familia}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-warmgray">
            {mesaNome || 'Sem mesa'} · {g.vinculo} ({g.lado})
            {g.restricoes_alimentares
              ? ` · Restrição: ${g.restricoes_alimentares}`
              : ''}
          </p>
        </div>

        {/* Botões rápidos de 1 toque */}
        <div className="grid grid-cols-3 gap-1.5 sm:flex sm:shrink-0">
          <button
            type="button"
            disabled={busyId === g.id}
            onClick={() => handleSetPresence(g, 'Presente')}
            className={`inline-flex items-center justify-center gap-1 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
              isPresente
                ? 'bg-olive text-white shadow-sm'
                : 'border border-hairline bg-white text-ink hover:border-olive/50 hover:text-olive'
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            Presente
          </button>

          <button
            type="button"
            disabled={busyId === g.id}
            onClick={() => handleSetPresence(g, 'Faltou')}
            className={`inline-flex items-center justify-center gap-1 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
              isFaltou
                ? 'bg-red-600 text-white shadow-sm'
                : 'border border-hairline bg-white text-warmgray hover:border-red-200 hover:text-red-700'
            }`}
          >
            <UserX className="h-3.5 w-3.5" />
            Faltou
          </button>

          <button
            type="button"
            disabled={busyId === g.id}
            onClick={() => handleSetPresence(g, 'Pendente')}
            className={`inline-flex items-center justify-center gap-1 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
              isPendente
                ? 'bg-ink text-white'
                : 'border border-hairline bg-white text-warmgray hover:text-ink'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            Pendente
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-[100dvh] pb-14">
      <header className="border-b border-hairline bg-card/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-4">
          <div>
            <p className="micro-label">RECEPÇÃO &amp; CHECK-IN</p>
            <h1 className="font-editorial text-2xl font-medium italic text-ink">
              {config.nomes_noivos}
            </h1>
          </div>

          <button
            type="button"
            onClick={() => {
              sessionStorage.removeItem(RECEPCAO_AUTH_KEY);
              setUnlocked(false);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white px-3.5 py-1.5 text-xs font-medium text-warmgray hover:text-red-700"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sair
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-5 px-4 pt-5">
        {/* Contadores ao vivo */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-hairline bg-card p-4 shadow-editorial">
            <p className="micro-label">ESPERADOS</p>
            <p className="font-editorial mt-1 text-3xl text-ink">{stats.total}</p>
          </div>
          <div className="rounded-2xl border border-olive/35 bg-olive-soft/70 p-4 shadow-editorial">
            <p className="micro-label text-olive">PRESENTES</p>
            <p className="font-editorial mt-1 text-3xl text-olive">
              {stats.presentes}{' '}
              <span className="text-lg font-sans font-semibold">
                ({stats.pct}%)
              </span>
            </p>
          </div>
          <div className="rounded-2xl border border-hairline bg-card p-4 shadow-editorial">
            <p className="micro-label">PENDENTES</p>
            <p className="font-editorial mt-1 text-3xl text-ink">
              {stats.pendentes}
            </p>
          </div>
          <div className="rounded-2xl border border-hairline bg-card p-4 shadow-editorial">
            <p className="micro-label">FALTAS</p>
            <p className="font-editorial mt-1 text-3xl text-red-700">
              {stats.faltas}
            </p>
          </div>
        </div>

        {/* Alternador Busca Dupla: Nome vs Mesa */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setViewMode('nome');
              setSelectedMesaId(null);
            }}
            className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-semibold transition ${
              viewMode === 'nome'
                ? 'bg-olive text-white shadow-sm'
                : 'border border-hairline bg-card text-warmgray hover:text-ink'
            }`}
          >
            <Users className="h-4 w-4" />
            Buscar por Nome
          </button>

          <button
            type="button"
            onClick={() => setViewMode('mesa')}
            className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-semibold transition ${
              viewMode === 'mesa'
                ? 'bg-olive text-white shadow-sm'
                : 'border border-hairline bg-card text-warmgray hover:text-ink'
            }`}
          >
            <Armchair className="h-4 w-4" />
            Visualizar por Mesa ({mesas.length})
          </button>
        </div>

        {viewMode === 'nome' ? (
          <div className="space-y-4">
            <div className="flex flex-col gap-3 rounded-3xl border border-hairline bg-card p-4 shadow-editorial sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-warmgray" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Digite o nome, família ou mesa do convidado..."
                  className="w-full rounded-xl border border-hairline bg-paper/70 py-2.5 pl-10 pr-4 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(['todos', 'Pendente', 'Presente', 'Faltou'] as const).map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                        statusFilter === st
                          ? 'bg-ink text-white'
                          : 'border border-hairline bg-paper text-warmgray hover:text-ink'
                      }`}
                    >
                      {st === 'todos' ? 'Todos' : st}
                    </button>
                  )
                )}
              </div>
            </div>

            {filteredByName.length === 0 ? (
              <div className="rounded-3xl border border-hairline bg-card p-10 text-center text-sm text-warmgray shadow-editorial">
                Nenhum convidado encontrado para esta busca.
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredByName.map(renderGuestRow)}
              </div>
            )}
          </div>
        ) : selectedMesaId ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-2xl border border-hairline bg-card px-5 py-3.5 shadow-editorial">
              <div>
                <p className="micro-label">CONVIDADOS DA MESA</p>
                <h2 className="font-editorial text-2xl font-medium italic text-ink">
                  {selectedMesaId === 'sem_mesa'
                    ? 'Convidados sem mesa'
                    : mesaMap.get(selectedMesaId)?.nome}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMesaId(null)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-hairline bg-paper px-3.5 py-2 text-xs font-semibold text-ink hover:border-olive/50"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Todas as Mesas
              </button>
            </div>

            <div className="space-y-2.5">
              {guestsInSelectedMesa.length === 0 ? (
                <p className="rounded-2xl border border-hairline bg-card p-8 text-center text-sm text-warmgray">
                  Nenhum convidado vinculado a esta mesa.
                </p>
              ) : (
                guestsInSelectedMesa.map(renderGuestRow)
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {mesas.map((mesa) => {
              const mesaGuests = expectedGuests.filter((g) => g.mesa_id === mesa.id);
              const arrived = mesaGuests.filter(
                (g) => g.chegou || g.status_presenca === 'Presente'
              ).length;
              const allArrived = mesaGuests.length > 0 && arrived === mesaGuests.length;

              return (
                <button
                  key={mesa.id}
                  type="button"
                  onClick={() => setSelectedMesaId(mesa.id)}
                  className={`flex flex-col justify-between rounded-2xl border p-5 text-left shadow-editorial transition hover:border-olive/60 ${
                    allArrived
                      ? 'border-olive/45 bg-olive-soft/50'
                      : 'border-hairline bg-card'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-editorial text-2xl font-medium italic text-ink">
                        {mesa.nome}
                      </p>
                      <p className="mt-1 text-xs text-warmgray">
                        {mesaGuests.length} convidados (capacidade {mesa.capacidade})
                      </p>
                    </div>
                    {allArrived && (
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-olive text-white">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-hairline/70 pt-3 text-xs">
                    <span className="font-semibold text-olive">
                      {arrived}/{mesaGuests.length} presentes
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-warmgray">
                      Abrir mesa →
                    </span>
                  </div>
                </button>
              );
            })}

            {expectedGuests.some((g) => !g.mesa_id) && (
              <button
                type="button"
                onClick={() => setSelectedMesaId('sem_mesa')}
                className="flex flex-col justify-between rounded-2xl border border-dashed border-hairline bg-card/80 p-5 text-left shadow-editorial transition hover:border-olive/50"
              >
                <div>
                  <p className="font-editorial text-2xl font-medium italic text-ink">
                    Sem mesa definida
                  </p>
                  <p className="mt-1 text-xs text-warmgray">
                    {expectedGuests.filter((g) => !g.mesa_id).length} convidados
                  </p>
                </div>
                <span className="mt-4 text-[10px] font-semibold uppercase tracking-wider text-olive">
                  Ver lista →
                </span>
              </button>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
