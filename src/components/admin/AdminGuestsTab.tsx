import { useMemo, useState, type FormEvent } from 'react';
import {
  Armchair,
  Check,
  Copy,
  Edit3,
  Layers,
  Loader2,
  MessageCircle,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  Convidado,
  LadoConvidado,
  Mesa,
  StatusRsvp,
  VinculoConvidado,
} from '../../types/database';
import { buildEventUrl } from '../../lib/eventoScope';
import { supabase } from '../../lib/supabase';

interface AdminGuestsTabProps {
  eventoId: string;
  eventoSlug: string;
  nomesNoivos: string;
  convidados: Convidado[];
  mesas: Mesa[];
  onRefresh: () => Promise<void>;
}

const LADO_OPTIONS: LadoConvidado[] = ['Noiva', 'Noivo', 'Ambos'];
const VINCULO_OPTIONS: VinculoConvidado[] = ['Família', 'Amigo', 'Padrinho'];
const RSVP_OPTIONS: StatusRsvp[] = ['Pendente', 'Confirmado', 'Recusado'];

export function AdminGuestsTab({
  eventoId,
  eventoSlug,
  nomesNoivos,
  convidados,
  mesas,
  onRefresh,
}: AdminGuestsTabProps) {
  // Gestão de Mesas
  const [editingMesa, setEditingMesa] = useState<Mesa | null>(null);
  const [mesaNome, setMesaNome] = useState('');
  const [mesaCap, setMesaCap] = useState(8);

  // Cadastro individual de convidado
  const [editingGuest, setEditingGuest] = useState<Convidado | null>(null);
  const [guestNome, setGuestNome] = useState('');
  const [guestFamilia, setGuestFamilia] = useState('');
  const [guestLado, setGuestLado] = useState<LadoConvidado>('Ambos');
  const [guestVinculo, setGuestVinculo] = useState<VinculoConvidado>('Amigo');
  const [guestRsvp, setGuestRsvp] = useState<StatusRsvp>('Confirmado');
  const [guestRestricoes, setGuestRestricoes] = useState('');
  const [guestMesaId, setGuestMesaId] = useState<string>('');

  // Importação rápida em bloco (opcional)
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkNames, setBulkNames] = useState('');
  const [bulkLado, setBulkLado] = useState<LadoConvidado>('Ambos');
  const [bulkVinculo, setBulkVinculo] = useState<VinculoConvidado>('Amigo');
  const [bulkRsvp, setBulkRsvp] = useState<StatusRsvp>('Confirmado');

  // Filtros
  const [search, setSearch] = useState('');
  const [filterLado, setFilterLado] = useState<string>('Todos');
  const [filterRsvp, setFilterRsvp] = useState<string>('Todos');
  const [filterVinculo, setFilterVinculo] = useState<string>('Todos');
  const [filterMesa, setFilterMesa] = useState<string>('Todas');
  const [groupByFamily, setGroupByFamily] = useState(false);

  const [busy, setBusy] = useState(false);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState('');

  async function handleCopyEventSubUrl(subPath: string) {
    const url = `${window.location.origin}${buildEventUrl(eventoSlug, subPath)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedPath(subPath);
      window.setTimeout(() => setCopiedPath(null), 2200);
    } catch {
      // noop
    }
  }

  const mesaMap = useMemo(() => {
    const map = new Map<string, Mesa>();
    for (const m of mesas) map.set(m.id, m);
    return map;
  }, [mesas]);

  const guestsByMesaId = useMemo(() => {
    const map = new Map<string, Convidado[]>();
    for (const g of convidados) {
      if (!g.mesa_id) continue;
      const list = map.get(g.mesa_id) ?? [];
      list.push(g);
      map.set(g.mesa_id, list);
    }
    return map;
  }, [convidados]);

  const existingFamilies = useMemo(() => {
    const set = new Set<string>();
    for (const g of convidados) {
      if (g.familia?.trim()) set.add(g.familia.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [convidados]);

  const stats = useMemo(() => {
    let confirmados = 0;
    let pendentes = 0;
    let recusados = 0;
    let semMesa = 0;
    for (const g of convidados) {
      if (g.status_rsvp === 'Confirmado') confirmados += 1;
      else if (g.status_rsvp === 'Recusado') recusados += 1;
      else pendentes += 1;
      if (!g.mesa_id && g.status_rsvp !== 'Recusado') semMesa += 1;
    }
    return {
      total: convidados.length,
      confirmados,
      pendentes,
      recusados,
      semMesa,
    };
  }, [convidados]);

  const filteredGuests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return convidados.filter((g) => {
      if (filterLado !== 'Todos' && g.lado !== filterLado) return false;
      if (filterRsvp !== 'Todos' && g.status_rsvp !== filterRsvp) return false;
      if (filterVinculo !== 'Todos' && g.vinculo !== filterVinculo) return false;
      if (filterMesa === 'sem_mesa' && g.mesa_id !== null) return false;
      if (
        filterMesa !== 'Todas' &&
        filterMesa !== 'sem_mesa' &&
        g.mesa_id !== filterMesa
      ) {
        return false;
      }
      if (!q) return true;
      return (
        g.nome.toLowerCase().includes(q) ||
        (g.familia || '').toLowerCase().includes(q) ||
        (g.restricoes_alimentares || '').toLowerCase().includes(q)
      );
    });
  }, [convidados, search, filterLado, filterRsvp, filterVinculo, filterMesa]);

  const groupedByFamilyList = useMemo(() => {
    const groups = new Map<string, Convidado[]>();
    for (const g of filteredGuests) {
      const fam = g.familia?.trim() || 'Sem família agrupada';
      const list = groups.get(fam) ?? [];
      list.push(g);
      groups.set(fam, list);
    }
    return Array.from(groups.entries()).sort((a, b) =>
      a[0].localeCompare(b[0], 'pt-BR')
    );
  }, [filteredGuests]);

  // --- Mesas CRUD ---
  function resetMesaForm() {
    setEditingMesa(null);
    setMesaNome('');
    setMesaCap(8);
  }

  async function handleSaveMesa(e: FormEvent) {
    e.preventDefault();
    if (!mesaNome.trim()) return;
    setBusy(true);
    setStatusMsg('');
    try {
      const payload = {
        nome: mesaNome.trim(),
        capacidade: Math.max(1, Number(mesaCap) || 8),
      };
      if (editingMesa) {
        const { error } = await supabase
          .from('mesas')
          .update(payload)
          .eq('id', editingMesa.id);
        if (error) throw new Error(error.message);
        setStatusMsg('Mesa atualizada!');
      } else {
        const { error } = await supabase
          .from('mesas')
          .insert({ ...payload, evento_id: eventoId });
        if (error) throw new Error(error.message);
        setStatusMsg('Mesa criada!');
      }
      resetMesaForm();
      await onRefresh();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Erro ao salvar mesa.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteMesa(mesa: Mesa) {
    if (
      !window.confirm(
        `Excluir "${mesa.nome}"? Os convidados vinculados ficarão sem mesa.`
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      await supabase
        .from('convidados')
        .update({ mesa_id: null })
        .eq('mesa_id', mesa.id);
      const { error } = await supabase.from('mesas').delete().eq('id', mesa.id);
      if (error) throw new Error(error.message);
      if (editingMesa?.id === mesa.id) resetMesaForm();
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  // --- Convidados CRUD ---
  function resetGuestForm() {
    setEditingGuest(null);
    setGuestNome('');
    setGuestFamilia('');
    setGuestLado('Ambos');
    setGuestVinculo('Amigo');
    setGuestRsvp('Confirmado');
    setGuestRestricoes('');
    setGuestMesaId('');
  }

  function startEditGuest(g: Convidado) {
    setEditingGuest(g);
    setGuestNome(g.nome);
    setGuestFamilia(g.familia || '');
    setGuestLado((g.lado as LadoConvidado) || 'Ambos');
    setGuestVinculo((g.vinculo as VinculoConvidado) || 'Amigo');
    setGuestRsvp((g.status_rsvp as StatusRsvp) || 'Pendente');
    setGuestRestricoes(g.restricoes_alimentares || '');
    setGuestMesaId(g.mesa_id || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSaveGuest(e: FormEvent) {
    e.preventDefault();
    if (!guestNome.trim()) return;
    setBusy(true);
    setStatusMsg('');
    try {
      const payload = {
        nome: guestNome.trim(),
        familia: guestFamilia.trim(),
        lado: guestLado,
        vinculo: guestVinculo,
        status_rsvp: guestRsvp,
        restricoes_alimentares: guestRestricoes.trim(),
        mesa_id: guestMesaId || null,
      };
      if (editingGuest) {
        const { error } = await supabase
          .from('convidados')
          .update(payload)
          .eq('id', editingGuest.id);
        if (error) throw new Error(error.message);
        setStatusMsg(`Convidado "${guestNome.trim()}" atualizado!`);
      } else {
        const { error } = await supabase
          .from('convidados')
          .insert({ ...payload, evento_id: eventoId });
        if (error) throw new Error(error.message);
        setStatusMsg(`Convidado "${guestNome.trim()}" cadastrado!`);
      }
      resetGuestForm();
      await onRefresh();
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : 'Erro ao salvar convidado.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleBulkImportGuests(e: FormEvent) {
    e.preventDefault();
    const lines = bulkNames
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    setBusy(true);
    setStatusMsg('');
    try {
      const payload = lines.map((nome) => ({
        nome,
        familia: '',
        lado: bulkLado,
        vinculo: bulkVinculo,
        status_rsvp: bulkRsvp,
        restricoes_alimentares: '',
        mesa_id: null,
        evento_id: eventoId,
      }));
      for (let i = 0; i < payload.length; i += 100) {
        const chunk = payload.slice(i, i + 100);
        const { error } = await supabase.from('convidados').insert(chunk);
        if (error) throw new Error(error.message);
      }
      setBulkNames('');
      setShowBulkModal(false);
      await onRefresh();
      setStatusMsg(`${lines.length} convidados adicionados à lista!`);
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : 'Erro ao importar convidados.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleQuickRsvp(g: Convidado, nextRsvp: StatusRsvp) {
    setBusy(true);
    try {
      await supabase
        .from('convidados')
        .update({ status_rsvp: nextRsvp })
        .eq('id', g.id);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleQuickAssignMesa(g: Convidado, nextMesaId: string) {
    setBusy(true);
    try {
      await supabase
        .from('convidados')
        .update({ mesa_id: nextMesaId || null })
        .eq('id', g.id);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteGuest(g: Convidado) {
    if (!window.confirm(`Remover "${g.nome}" da lista de convidados?`)) return;
    setBusy(true);
    try {
      const { error } = await supabase.from('convidados').delete().eq('id', g.id);
      if (error) throw new Error(error.message);
      if (editingGuest?.id === g.id) resetGuestForm();
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  const buildRsvpWhatsappLink = (guestName: string) => {
    const rsvpUrl = `${window.location.origin}${buildEventUrl(eventoSlug, '/rsvp')}`;
    const msg = `Olá, ${guestName}! 💕 Estamos preparando tudo com muito carinho para o casamento de ${nomesNoivos}. Por favor, confirme sua presença e nos avise caso tenha alguma restrição alimentar neste link: ${rsvpUrl}`;
    return `https://wa.me/?text=${encodeURIComponent(msg)}`;
  };

  const rsvpBadgeCls = (status: string) => {
    if (status === 'Confirmado') return 'bg-olive-soft text-olive border-olive/30';
    if (status === 'Recusado') return 'bg-red-50 text-red-700 border-red-200';
    return 'bg-amber-50 text-amber-800 border-amber-200';
  };

  return (
    <div className="space-y-6">
      {/* Métricas RSVP e Mesas */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-hairline bg-card p-4 shadow-editorial">
          <p className="micro-label">TOTAL CONVIDADOS</p>
          <p className="font-editorial mt-1 text-3xl text-ink">{stats.total}</p>
        </div>
        <div className="rounded-2xl border border-hairline bg-card p-4 shadow-editorial">
          <p className="micro-label">CONFIRMADOS</p>
          <p className="font-editorial mt-1 text-3xl text-olive">
            {stats.confirmados}
          </p>
        </div>
        <div className="rounded-2xl border border-hairline bg-card p-4 shadow-editorial">
          <p className="micro-label">PENDENTES / RECUSADOS</p>
          <p className="font-editorial mt-1 text-3xl text-ink">
            {stats.pendentes}{' '}
            <span className="text-lg text-warmgray">/ {stats.recusados}</span>
          </p>
        </div>
        <div className="rounded-2xl border border-hairline bg-card p-4 shadow-editorial">
          <p className="micro-label">MESAS / SEM MESA</p>
          <p className="font-editorial mt-1 text-3xl text-ink">
            {mesas.length}{' '}
            <span className="text-lg text-warmgray">({stats.semMesa} s/ mesa)</span>
          </p>
        </div>
      </div>

      {/* Links exclusivos do evento para Recepção & RSVP */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-hairline bg-card px-4 py-3 shadow-sm">
        <span className="micro-label">LINKS DO EVENTO (/e/{eventoSlug})</span>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleCopyEventSubUrl('/recepcao')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-olive/35 bg-olive-soft px-3 py-1.5 text-xs font-semibold text-olive transition hover:bg-olive hover:text-white"
          >
            {copiedPath === '/recepcao' ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copiedPath === '/recepcao'
              ? 'Link Recepção Copiado!'
              : 'Copiar Link Recepção'}
          </button>
          <button
            type="button"
            onClick={() => handleCopyEventSubUrl('/rsvp')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-hairline bg-paper px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-olive/50"
          >
            {copiedPath === '/rsvp' ? (
              <Check className="h-3.5 w-3.5 text-olive" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-olive" />
            )}
            {copiedPath === '/rsvp' ? 'Link RSVP Copiado!' : 'Copiar Link RSVP'}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="flex items-center justify-between rounded-2xl border border-olive/30 bg-olive-soft px-4 py-3 text-xs font-medium text-olive">
          <span>{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg('')}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Grid: Cadastrar Convidado + Gestão de Mesas */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Cadastro Individual / Família */}
        <form
          onSubmit={handleSaveGuest}
          className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial lg:col-span-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="micro-label">
                {editingGuest ? 'EDITAR CONVIDADO' : 'CADASTRO DE CONVIDADOS'}
              </p>
              <h2 className="font-editorial mt-1 text-2xl font-medium italic text-ink">
                {editingGuest ? editingGuest.nome : 'Adicionar Convidado ou Família'}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              {editingGuest && (
                <button
                  type="button"
                  onClick={resetGuestForm}
                  className="text-xs font-medium text-warmgray hover:text-ink"
                >
                  Cancelar
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowBulkModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-olive/35 bg-olive-soft px-3 py-1.5 text-xs font-semibold text-olive transition hover:bg-olive hover:text-white"
              >
                <Users className="h-3.5 w-3.5" />
                Colar Vários Nomes
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="micro-label block">Nome completo</label>
              <input
                type="text"
                required
                value={guestNome}
                onChange={(e) => setGuestNome(e.target.value)}
                placeholder="Ex.: Tio Marcos Oliveira"
                className="mt-1 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="micro-label block">Família / Grupo (opcional)</label>
              <input
                type="text"
                list="familias-list"
                value={guestFamilia}
                onChange={(e) => setGuestFamilia(e.target.value)}
                placeholder="Ex.: Família Oliveira"
                className="mt-1 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
              />
              <datalist id="familias-list">
                {existingFamilies.map((f) => (
                  <option key={f} value={f} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="micro-label block">Lado</label>
              <select
                value={guestLado}
                onChange={(e) => setGuestLado(e.target.value as LadoConvidado)}
                className="mt-1 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
              >
                {LADO_OPTIONS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="micro-label block">Vínculo</label>
              <select
                value={guestVinculo}
                onChange={(e) => setGuestVinculo(e.target.value as VinculoConvidado)}
                className="mt-1 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
              >
                {VINCULO_OPTIONS.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="micro-label block">Status RSVP</label>
              <select
                value={guestRsvp}
                onChange={(e) => setGuestRsvp(e.target.value as StatusRsvp)}
                className="mt-1 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
              >
                {RSVP_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="micro-label block">Mesa</label>
              <select
                value={guestMesaId}
                onChange={(e) => setGuestMesaId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
              >
                <option value="">Sem mesa definida</option>
                {mesas.map((m) => {
                  const occ = (guestsByMesaId.get(m.id) ?? []).length;
                  return (
                    <option key={m.id} value={m.id}>
                      {m.nome} ({occ}/{m.capacidade})
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="micro-label block">
                Restrições Alimentares (opcional)
              </label>
              <input
                type="text"
                value={guestRestricoes}
                onChange={(e) => setGuestRestricoes(e.target.value)}
                placeholder="Ex.: Celíaco, Intolerante à lactose, Vegano..."
                className="mt-1 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="submit"
              disabled={busy || !guestNome.trim()}
              className="inline-flex items-center gap-2 rounded-2xl bg-olive px-5 py-3 text-xs font-semibold uppercase tracking-[0.15em] text-white transition hover:bg-olive-hover disabled:opacity-55"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : editingGuest ? (
                <Check className="h-4 w-4" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
              {editingGuest ? 'Salvar Convidado' : 'Cadastrar Convidado'}
            </button>
          </div>
        </form>

        {/* Gestão de Mesas */}
        <div className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial">
          <div className="flex items-center justify-between">
            <div>
              <p className="micro-label">MAPA DE ASSENTOS</p>
              <h2 className="font-editorial mt-1 text-2xl font-medium italic text-ink">
                Mesas ({mesas.length})
              </h2>
            </div>
            <Armchair className="h-5 w-5 text-olive" />
          </div>

          <form onSubmit={handleSaveMesa} className="mt-4 space-y-2.5">
            <input
              type="text"
              required
              value={mesaNome}
              onChange={(e) => setMesaNome(e.target.value)}
              placeholder="Ex.: Mesa 01 - Família Noiva"
              className="w-full rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
            />
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={30}
                value={mesaCap}
                onChange={(e) => setMesaCap(Number(e.target.value))}
                className="w-24 rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
              />
              <span className="text-xs text-warmgray">lugares</span>
              <button
                type="submit"
                disabled={busy}
                className="ml-auto inline-flex items-center gap-1 rounded-xl bg-ink px-3.5 py-2 text-xs font-semibold text-white hover:bg-olive"
              >
                {editingMesa ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                {editingMesa ? 'Salvar' : 'Criar Mesa'}
              </button>
              {editingMesa && (
                <button
                  type="button"
                  onClick={resetMesaForm}
                  className="rounded-xl border border-hairline p-2 text-warmgray"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </form>

          {mesas.length === 0 ? (
            <p className="mt-6 text-center text-xs text-warmgray">
              Nenhuma mesa cadastrada ainda.
            </p>
          ) : (
            <ul className="mt-4 max-h-[340px] space-y-2.5 overflow-y-auto pr-1">
              {mesas.map((m) => {
                const seated = guestsByMesaId.get(m.id) ?? [];
                const ratio =
                  m.capacidade > 0
                    ? Math.min(100, Math.round((seated.length / m.capacidade) * 100))
                    : 0;
                const full = seated.length >= m.capacidade;

                return (
                  <li
                    key={m.id}
                    className="rounded-2xl border border-hairline bg-paper/55 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-semibold text-ink">
                        {m.nome}
                      </p>
                      <div className="flex shrink-0 items-center gap-1">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            full
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-olive-soft text-olive'
                          }`}
                        >
                          {seated.length}/{m.capacidade}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMesa(m);
                            setMesaNome(m.nome);
                            setMesaCap(m.capacidade);
                          }}
                          className="p-1 text-warmgray hover:text-ink"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteMesa(m)}
                          className="p-1 text-warmgray hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-hairline">
                      <div
                        style={{ width: `${ratio}%` }}
                        className={`h-full rounded-full ${
                          full ? 'bg-amber-600' : 'bg-olive'
                        }`}
                      />
                    </div>

                    {seated.length > 0 && (
                      <p className="mt-1.5 line-clamp-2 text-[11px] text-warmgray">
                        {seated.map((s) => s.nome).join(', ')}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Lista de Convidados com Busca, Filtros e Agrupamento por Família */}
      <div className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial">
        <div className="flex flex-col gap-4 border-b border-hairline pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-editorial text-2xl font-medium italic text-ink">
              Lista de Convidados ({filteredGuests.length})
            </h3>

            <button
              type="button"
              onClick={() => setGroupByFamily((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                groupByFamily
                  ? 'bg-olive text-white'
                  : 'border border-hairline bg-paper text-warmgray hover:text-ink'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              Agrupar por Família
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-5">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-warmgray" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar nome, família ou restrição..."
                className="w-full rounded-xl border border-hairline bg-paper/60 py-2 pl-9 pr-3 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={filterRsvp}
              onChange={(e) => setFilterRsvp(e.target.value)}
              className="rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-xs font-medium text-ink"
            >
              <option value="Todos">RSVP: Todos</option>
              {RSVP_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>

            <select
              value={filterLado}
              onChange={(e) => setFilterLado(e.target.value)}
              className="rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-xs font-medium text-ink"
            >
              <option value="Todos">Lado: Todos</option>
              {LADO_OPTIONS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>

            <select
              value={filterMesa}
              onChange={(e) => setFilterMesa(e.target.value)}
              className="rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-xs font-medium text-ink"
            >
              <option value="Todas">Mesa: Todas</option>
              <option value="sem_mesa">Sem mesa</option>
              {mesas.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nome}
                </option>
              ))}
            </select>
          </div>

          {/* Filtro rápido de Vínculo */}
          <div className="flex flex-wrap gap-1.5">
            {['Todos', ...VINCULO_OPTIONS].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setFilterVinculo(v)}
                className={`rounded-full px-3 py-1 text-[11px] font-medium ${
                  filterVinculo === v
                    ? 'bg-ink text-white'
                    : 'border border-hairline bg-paper/60 text-warmgray hover:text-ink'
                }`}
              >
                {v}
              </button>
            ))}
          </div>
        </div>

        {filteredGuests.length === 0 ? (
          <p className="py-10 text-center text-sm text-warmgray">
            Nenhum convidado encontrado. Cadastre individualmente acima ou use &ldquo;Colar
            Vários Nomes&rdquo;.
          </p>
        ) : groupByFamily ? (
          <div className="mt-4 space-y-5">
            {groupedByFamilyList.map(([famName, famGuests]) => (
              <div
                key={famName}
                className="rounded-2xl border border-hairline bg-paper/45 p-4"
              >
                <div className="mb-2 flex items-center justify-between border-b border-hairline pb-2">
                  <h4 className="font-editorial text-xl font-medium italic text-ink">
                    {famName}
                  </h4>
                  <span className="text-xs font-medium text-warmgray">
                    {famGuests.length}{' '}
                    {famGuests.length === 1 ? 'pessoa' : 'pessoas'}
                  </span>
                </div>
                <ul className="divide-y divide-hairline/70">
                  {famGuests.map((g) => (
                    <li
                      key={g.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                    >
                      <div>
                        <span className="text-sm font-semibold text-ink">
                          {g.nome}
                        </span>
                        <span className="ml-2 text-warmgray">
                          {g.lado} · {g.vinculo}
                          {g.mesa_id && mesaMap.get(g.mesa_id)
                            ? ` · ${mesaMap.get(g.mesa_id)?.nome}`
                            : ''}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${rsvpBadgeCls(
                            g.status_rsvp
                          )}`}
                        >
                          {g.status_rsvp}
                        </span>
                        <button
                          type="button"
                          onClick={() => startEditGuest(g)}
                          className="p-1 text-warmgray hover:text-ink"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          <ul className="divide-y divide-hairline">
            {filteredGuests.map((g) => (
              <li
                key={g.id}
                className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-ink">{g.nome}</span>
                    {g.familia && (
                      <span className="rounded-full bg-paper px-2.5 py-0.5 text-[10px] font-medium text-warmgray">
                        {g.familia}
                      </span>
                    )}
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${rsvpBadgeCls(
                        g.status_rsvp
                      )}`}
                    >
                      {g.status_rsvp}
                    </span>
                    {g.cartao_id && (
                      <span className="rounded-full bg-olive-soft px-2 py-0.5 text-[10px] font-semibold text-olive">
                        Cartão vinculado
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-warmgray">
                    Lado: {g.lado} · {g.vinculo}
                    {g.restricoes_alimentares
                      ? ` · Restrição: ${g.restricoes_alimentares}`
                      : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={g.status_rsvp}
                    onChange={(e) =>
                      handleQuickRsvp(g, e.target.value as StatusRsvp)
                    }
                    className="rounded-xl border border-hairline bg-paper/70 px-2.5 py-1.5 text-xs text-ink"
                  >
                    {RSVP_OPTIONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>

                  <select
                    value={g.mesa_id || ''}
                    onChange={(e) => handleQuickAssignMesa(g, e.target.value)}
                    className="max-w-[170px] rounded-xl border border-hairline bg-paper/70 px-2.5 py-1.5 text-xs text-ink"
                  >
                    <option value="">Sem mesa</option>
                    {mesas.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nome}
                      </option>
                    ))}
                  </select>

                  <a
                    href={buildRsvpWhatsappLink(g.nome)}
                    target="_blank"
                    rel="noreferrer"
                    title="Convidar para confirmar RSVP no WhatsApp"
                    className="inline-flex items-center gap-1 rounded-xl bg-[#25D366] px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#1FB857]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    Enviar RSVP no WhatsApp
                  </a>

                  <button
                    type="button"
                    onClick={() => startEditGuest(g)}
                    className="rounded-lg p-1.5 text-warmgray hover:bg-paper hover:text-ink"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteGuest(g)}
                    className="rounded-lg p-1.5 text-warmgray hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Modal de importação em bloco */}
      {showBulkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleBulkImportGuests}
            className="w-full max-w-md rounded-3xl border border-hairline bg-card p-6 shadow-editorial-lg"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="micro-label">IMPORTAÇÃO RÁPIDA</p>
                <h3 className="font-editorial mt-1 text-2xl font-medium italic text-ink">
                  Colar Lista de Nomes
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="rounded-full p-1 text-warmgray hover:bg-paper"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <textarea
              rows={6}
              value={bulkNames}
              onChange={(e) => setBulkNames(e.target.value)}
              placeholder={'Tio Marcos\nTia Cláudia\nMariana Silva...'}
              className="mt-4 w-full rounded-2xl border border-hairline bg-paper/60 p-3.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
            />

            <div className="mt-3 grid grid-cols-3 gap-2">
              <select
                value={bulkLado}
                onChange={(e) => setBulkLado(e.target.value as LadoConvidado)}
                className="rounded-xl border border-hairline bg-paper/60 px-2.5 py-2 text-xs"
              >
                {LADO_OPTIONS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
              <select
                value={bulkVinculo}
                onChange={(e) => setBulkVinculo(e.target.value as VinculoConvidado)}
                className="rounded-xl border border-hairline bg-paper/60 px-2.5 py-2 text-xs"
              >
                {VINCULO_OPTIONS.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
              <select
                value={bulkRsvp}
                onChange={(e) => setBulkRsvp(e.target.value as StatusRsvp)}
                className="rounded-xl border border-hairline bg-paper/60 px-2.5 py-2 text-xs"
              >
                {RSVP_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="rounded-xl border border-hairline px-4 py-2 text-xs font-medium text-warmgray"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy || !bulkNames.trim()}
                className="rounded-xl bg-olive px-5 py-2 text-xs font-semibold uppercase tracking-wider text-white disabled:opacity-50"
              >
                Importar
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
