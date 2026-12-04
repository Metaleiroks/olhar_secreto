import { useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  Loader2,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { Missao } from '../../types/database';
import { MISSOES_PRONTAS_CASAMENTO } from '../../data/presetMissions';
import { supabase } from '../../lib/supabase';

interface AdminMissionsTabProps {
  missoes: Missao[];
  onRefresh: () => Promise<void>;
}

const DEFAULT_CATEGORIES = [
  'Cerimônia',
  'Brindes & Emoção',
  'Pista de Dança',
  'Detalhes & Look',
  'Bastidores & Diversão',
  'Geral',
];

export function AdminMissionsTab({ missoes, onRefresh }: AdminMissionsTabProps) {
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Cerimônia');
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('Todas');

  const [editingId, setEditingId] = useState<number | string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState('');

  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const categories = useMemo(() => {
    const set = new Set<string>(DEFAULT_CATEGORIES);
    for (const m of missoes) {
      if (m.categoria) set.add(m.categoria);
    }
    return ['Todas', ...Array.from(set)];
  }, [missoes]);

  const filteredMissions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return missoes.filter((m) => {
      if (filterCat !== 'Todas' && m.categoria !== filterCat) return false;
      if (q && !m.titulo.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [missoes, search, filterCat]);

  async function handleLoad40Presets() {
    setBusy(true);
    setStatusMsg('');
    try {
      const existingTitles = new Set(
        missoes.map((m) => m.titulo.trim().toLowerCase())
      );

      const toInsert = MISSOES_PRONTAS_CASAMENTO.filter(
        (preset) => !existingTitles.has(preset.titulo.trim().toLowerCase())
      ).map((preset) => ({
        titulo: preset.titulo,
        categoria: preset.categoria,
        ativa: true,
      }));

      if (toInsert.length === 0) {
        setStatusMsg('Todas as 40 missões prontas já estão cadastradas no banco!');
        return;
      }

      const { error } = await supabase.from('missoes').insert(toInsert);
      if (error) throw new Error(error.message);

      await onRefresh();
      setStatusMsg(
        `${toInsert.length} ${
          toInsert.length === 1 ? 'nova missão adicionada' : 'novas missões adicionadas'
        } com sucesso!`
      );
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : 'Erro ao carregar missões prontas.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateMission(e: FormEvent) {
    e.preventDefault();
    const titulo = newTitle.trim();
    if (!titulo) return;

    setBusy(true);
    setStatusMsg('');
    try {
      const { error } = await supabase.from('missoes').insert({
        titulo,
        categoria: newCategory.trim() || 'Geral',
        ativa: true,
      });
      if (error) throw new Error(error.message);
      setNewTitle('');
      await onRefresh();
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : 'Erro ao criar missão.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleActive(missao: Missao) {
    setBusy(true);
    try {
      const { error } = await supabase
        .from('missoes')
        .update({ ativa: !missao.ativa })
        .eq('id', missao.id);
      if (error) throw new Error(error.message);
      await onRefresh();
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : 'Erro ao atualizar status.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveEdit(id: number | string) {
    const titulo = editTitle.trim();
    if (!titulo) return;

    setBusy(true);
    try {
      const { error } = await supabase
        .from('missoes')
        .update({ titulo, categoria: editCategory.trim() || 'Geral' })
        .eq('id', id);
      if (error) throw new Error(error.message);
      setEditingId(null);
      await onRefresh();
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : 'Erro ao editar missão.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteMission(missao: Missao) {
    if (
      !window.confirm(
        `Excluir a missão "${missao.titulo}"? Se ela estiver vinculada a algum cartão impresso, será removida da lista dele.`
      )
    ) {
      return;
    }

    setBusy(true);
    setStatusMsg('');
    try {
      // Remove vínculos antes para evitar erro de chave estrangeira
      await supabase.from('cartoes_missoes').delete().eq('missao_id', missao.id);
      await supabase
        .from('envios')
        .update({ missao_id: null })
        .eq('missao_id', missao.id);

      const { error } = await supabase.from('missoes').delete().eq('id', missao.id);
      if (error) throw new Error(error.message);
      await onRefresh();
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : 'Erro ao excluir missão.'
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Ação rápida: Carregar 40 missões */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-hairline bg-card p-6 shadow-editorial sm:flex-row sm:items-center">
        <div>
          <p className="micro-label">BIBLIOTECA EDITORIAL PT-BR</p>
          <h2 className="font-editorial mt-1 text-2xl font-medium italic text-ink">
            Banco de Missões ({missoes.length})
          </h2>
          <p className="mt-1 text-xs text-warmgray">
            {missoes.filter((m) => m.ativa).length} ativas disponíveis para sorteio nos
            cartões.
          </p>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={handleLoad40Presets}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-olive px-5 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-olive-hover disabled:opacity-60"
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          Carregar 40 missões prontas de casamento
        </button>
      </div>

      {statusMsg && (
        <div className="flex items-center justify-between rounded-2xl border border-olive/30 bg-olive-soft px-4 py-3 text-xs font-medium text-olive">
          <span>{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg('')}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Criar nova missão */}
      <form
        onSubmit={handleCreateMission}
        className="rounded-3xl border border-hairline bg-card p-5 shadow-editorial"
      >
        <p className="micro-label mb-3">ADICIONAR NOVA MISSÃO PERSONALIZADA</p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Ex.: O padrinho chorando na cerimônia"
            className="flex-1 rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
          />
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            className="rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
          >
            {DEFAULT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={busy || !newTitle.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-ink px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-olive disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Criar
          </button>
        </div>
      </form>

      {/* Filtros + Lista */}
      <div className="rounded-3xl border border-hairline bg-card p-5 shadow-editorial">
        <div className="flex flex-col gap-3 border-b border-hairline pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-warmgray" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar missão..."
              className="w-full rounded-xl border border-hairline bg-paper/60 py-2 pl-9 pr-3 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilterCat(cat)}
                className={`rounded-full px-3 py-1 text-xs transition ${
                  filterCat === cat
                    ? 'bg-olive text-white'
                    : 'border border-hairline bg-paper/60 text-warmgray hover:text-ink'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {filteredMissions.length === 0 ? (
          <p className="py-8 text-center text-sm text-warmgray">
            Nenhuma missão encontrada. Clique em &ldquo;Carregar 40 missões prontas de
            casamento&rdquo; acima para começar!
          </p>
        ) : (
          <ul className="divide-y divide-hairline">
            {filteredMissions.map((missao) => {
              const isEditing = editingId === missao.id;

              return (
                <li
                  key={String(missao.id)}
                  className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                >
                  {isEditing ? (
                    <div className="flex flex-1 flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="flex-1 rounded-xl border border-olive bg-white px-3 py-1.5 text-sm text-ink focus:outline-none"
                      />
                      <select
                        value={editCategory}
                        onChange={(e) => setEditCategory(e.target.value)}
                        className="rounded-xl border border-hairline bg-white px-3 py-1.5 text-sm text-ink focus:outline-none"
                      >
                        {DEFAULT_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(missao.id)}
                          className="inline-flex items-center gap-1 rounded-xl bg-olive px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Salvar
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-xl border border-hairline px-3 py-1.5 text-xs text-warmgray"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm font-medium ${
                            missao.ativa ? 'text-ink' : 'text-warmgray line-through'
                          }`}
                        >
                          {missao.titulo}
                        </p>
                        <span className="mt-0.5 inline-block rounded-full bg-paper px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-warmgray">
                          {missao.categoria || 'Geral'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(missao)}
                          className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                            missao.ativa
                              ? 'bg-olive-soft text-olive hover:bg-olive hover:text-white'
                              : 'border border-hairline bg-paper text-warmgray hover:text-ink'
                          }`}
                        >
                          {missao.ativa ? 'Ativa' : 'Inativa'}
                        </button>
                        <button
                          type="button"
                          title="Editar missão"
                          onClick={() => {
                            setEditingId(missao.id);
                            setEditTitle(missao.titulo);
                            setEditCategory(missao.categoria || 'Geral');
                          }}
                          className="rounded-lg p-1.5 text-warmgray transition hover:bg-paper hover:text-ink"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          title="Excluir missão"
                          onClick={() => handleDeleteMission(missao)}
                          className="rounded-lg p-1.5 text-warmgray transition hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
