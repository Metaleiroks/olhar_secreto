import { useState, type FormEvent } from 'react';
import {
  Check,
  Clock,
  Loader2,
  MessageCircle,
  Plus,
  Trash2,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import type { EquipeDiaMembro, StatusEquipeDia } from '../../types/database';
import { buildWhatsappUrl, supabase } from '../../lib/supabase';

interface AdminTeamDayTabProps {
  eventoId: string;
  equipe: EquipeDiaMembro[];
  onRefresh: () => Promise<void>;
}

const TEAM_STATUSES: StatusEquipeDia[] = ['Confirmado', 'Chegou', 'Faltou'];

export function AdminTeamDayTab({
  eventoId,
  equipe,
  onRefresh,
}: AdminTeamDayTabProps) {
  const [nome, setNome] = useState('');
  const [funcao, setFuncao] = useState('');
  const [telefone, setTelefone] = useState('');
  const [horarioChegada, setHorarioChegada] = useState('15:00');
  const [observacoes, setObservacoes] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!nome.trim() || !funcao.trim()) return;
    setBusy(true);
    try {
      const { error } = await supabase.from('equipe_dia').insert({
        nome: nome.trim(),
        funcao: funcao.trim(),
        telefone: telefone.trim(),
        horario_chegada: horarioChegada.trim(),
        status: 'Confirmado',
        observacoes: observacoes.trim(),
        evento_id: eventoId,
      });
      if (error) throw error;
      setNome('');
      setFuncao('');
      setTelefone('');
      setObservacoes('');
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleStatus(m: EquipeDiaMembro, status: StatusEquipeDia) {
    setBusy(true);
    try {
      await supabase.from('equipe_dia').update({ status }).eq('id', m.id);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(m: EquipeDiaMembro) {
    if (!window.confirm(`Remover "${m.nome}" da equipe do dia?`)) return;
    setBusy(true);
    try {
      await supabase.from('equipe_dia').delete().eq('id', m.id);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  const arrivedCount = equipe.filter((e) => e.status === 'Chegou').length;

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="micro-label">CONTROLE DE STAFF NO LOCAL</p>
            <h2 className="font-editorial mt-1 flex items-center gap-2 text-2xl font-medium italic text-ink">
              <Users className="h-5 w-5 text-olive" />
              Equipe do Dia ({arrivedCount}/{equipe.length} chegaram)
            </h2>
          </div>
        </div>

        <form
          onSubmit={handleCreate}
          className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-12"
        >
          <input
            type="text"
            required
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Nome completo"
            className="rounded-xl border border-hairline bg-paper/60 px-3 py-2.5 text-sm sm:col-span-3"
          />
          <input
            type="text"
            required
            value={funcao}
            onChange={(e) => setFuncao(e.target.value)}
            placeholder="Função (ex.: Recepcionista, Segurança)"
            className="rounded-xl border border-hairline bg-paper/60 px-3 py-2.5 text-sm sm:col-span-3"
          />
          <input
            type="tel"
            value={telefone}
            onChange={(e) => setTelefone(e.target.value)}
            placeholder="WhatsApp"
            className="rounded-xl border border-hairline bg-paper/60 px-3 py-2.5 text-sm sm:col-span-2"
          />
          <input
            type="text"
            value={horarioChegada}
            onChange={(e) => setHorarioChegada(e.target.value)}
            placeholder="Chegada (15:00)"
            className="rounded-xl border border-hairline bg-paper/60 px-3 py-2.5 text-sm sm:col-span-2"
          />
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center justify-center gap-1 rounded-xl bg-olive px-3 py-2.5 text-xs font-semibold uppercase text-white hover:bg-olive-hover sm:col-span-2"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Adicionar
          </button>
          <input
            type="text"
            value={observacoes}
            onChange={(e) => setObservacoes(e.target.value)}
            placeholder="Observações (ex.: Responsável pelo cortejo da entrada)"
            className="rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-xs sm:col-span-12"
          />
        </form>
      </div>

      <div className="rounded-3xl border border-hairline bg-card p-5 shadow-editorial">
        {equipe.length === 0 ? (
          <p className="py-8 text-center text-sm text-warmgray">
            Nenhum membro de equipe cadastrado ainda.
          </p>
        ) : (
          <ul className="divide-y divide-hairline">
            {equipe.map((m) => {
              const waUrl = buildWhatsappUrl(m.telefone);
              return (
                <li
                  key={m.id}
                  className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-ink">{m.nome}</span>
                      <span className="rounded-full bg-olive-soft px-2.5 py-0.5 text-[10px] font-semibold text-olive">
                        {m.funcao}
                      </span>
                      {m.horario_chegada && (
                        <span className="inline-flex items-center gap-1 text-xs text-warmgray">
                          <Clock className="h-3 w-3" />
                          {m.horario_chegada}
                        </span>
                      )}
                    </div>
                    {m.observacoes && (
                      <p className="mt-0.5 text-xs text-warmgray">{m.observacoes}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {TEAM_STATUSES.map((st) => {
                      const active = m.status === st;
                      const cls =
                        st === 'Chegou'
                          ? active
                            ? 'bg-olive text-white'
                            : 'border border-hairline bg-white text-ink'
                          : st === 'Faltou'
                            ? active
                              ? 'bg-red-600 text-white'
                              : 'border border-hairline bg-white text-warmgray'
                            : active
                              ? 'bg-ink text-white'
                              : 'border border-hairline bg-white text-warmgray';
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleStatus(m, st)}
                          className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold transition ${cls}`}
                        >
                          {st === 'Chegou' && <UserCheck className="h-3 w-3" />}
                          {st === 'Faltou' && <UserX className="h-3 w-3" />}
                          {st === 'Confirmado' && <Check className="h-3 w-3" />}
                          {st}
                        </button>
                      );
                    })}

                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl bg-[#25D366] px-2.5 py-1.5 text-[11px] font-semibold text-white"
                      >
                        <MessageCircle className="h-3 w-3" />
                        WhatsApp
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDelete(m)}
                      className="rounded-lg p-1.5 text-warmgray hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
