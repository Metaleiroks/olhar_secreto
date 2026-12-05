import { useState, type FormEvent } from 'react';
import {
  Check,
  CopyCheck,
  Layers,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { Evento, ModeloEvento } from '../../types/database';
import { supabase } from '../../lib/supabase';

interface AdminTemplatesTabProps {
  ownerId: string;
  modelos: ModeloEvento[];
  eventos: Evento[];
  onRefresh: () => Promise<void>;
}

const PRESET_TEMPLATES = [
  {
    nome: 'Casamento Clássico',
    tarefas_padrao: [
      { titulo: 'Definir lista final de convidados e RSVP', prazo: '45 dias antes' },
      { titulo: 'Confirmar horários de chegada de todos os fornecedores', prazo: '15 dias antes' },
      { titulo: 'Prova final do traje dos noivos', prazo: '10 dias antes' },
      { titulo: 'Fechar mapa de mesas e imprimir cartões QR Code', prazo: '7 dias antes' },
      { titulo: 'Ensaio do cortejo e entrega das alianças', prazo: '2 dias antes' },
    ],
    cronograma_padrao: [
      { horario: '16:30', titulo: 'Recepção dos Convidados', descricao: 'Som ambiente e boas-vindas.' },
      { horario: '17:00', titulo: 'Cerimônia & Votos', descricao: 'Cortejo oficial e troca de alianças.' },
      { horario: '18:15', titulo: 'Coquetel & Safári Fotográfico', descricao: 'Fotos protocolares e missões.' },
      { horario: '19:45', titulo: 'Jantar dos Convidados', descricao: 'Abertura do buffet principal.' },
      { horario: '21:15', titulo: 'Valsa, Bolo & Operação Gravata', descricao: 'Abertura oficial da pista.' },
    ],
  },
  {
    nome: '15 Anos',
    tarefas_padrao: [
      { titulo: 'Ensaio da valsa com os 15 casais', prazo: '15 dias antes' },
      { titulo: 'Aprovar playlist e efeitos de pista com DJ', prazo: '10 dias antes' },
      { titulo: 'Conferir troca de vestidos e camarim', prazo: '5 dias antes' },
      { titulo: 'Imprimir displays de mesa e plaquinhas', prazo: '5 dias antes' },
    ],
    cronograma_padrao: [
      { horario: '19:30', titulo: 'Recepção & Cabine de Fotos', descricao: 'Chegada dos convidados e fotos.' },
      { horario: '20:30', titulo: 'Entrada Triunfal & Valsa', descricao: 'Cerimonial dos 15 anos e homenagens.' },
      { horario: '21:30', titulo: 'Jantar & Mesa de Doces', descricao: 'Serviço completo e drinks sem álcool.' },
      { horario: '22:30', titulo: 'Balada Teen & DJ', descricao: 'Abertura da pista com pista de LED.' },
    ],
  },
  {
    nome: 'Corporativo',
    tarefas_padrao: [
      { titulo: 'Validar rider técnico, telão e microfones', prazo: '10 dias antes' },
      { titulo: 'Confirmar lista de credenciamento na recepção', prazo: '3 dias antes' },
      { titulo: 'Alinhar coffee break e coquetel de networking', prazo: '5 dias antes' },
    ],
    cronograma_padrao: [
      { horario: '18:30', titulo: 'Credenciamento & Welcome Coffee', descricao: 'Check-in na recepção.' },
      { horario: '19:15', titulo: 'Abertura Institucional', descricao: 'Boas-vindas e apresentação no telão.' },
      { horario: '20:30', titulo: 'Coquetel de Networking', descricao: 'Integração entre convidados.' },
    ],
  },
];

export function AdminTemplatesTab({
  ownerId,
  modelos,
  eventos,
  onRefresh,
}: AdminTemplatesTabProps) {
  const [targetEventoId, setTargetEventoId] = useState(() => eventos[0]?.id || '');
  const [nome, setNome] = useState('');
  const [tarefasText, setTarefasText] = useState('');
  const [cronogramaText, setCronogramaText] = useState('');

  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  async function handleLoadPresets() {
    setBusy(true);
    setStatusMsg('');
    try {
      const existing = new Set(modelos.map((m) => m.nome.trim().toLowerCase()));
      const toInsert = PRESET_TEMPLATES.filter(
        (p) => !existing.has(p.nome.toLowerCase())
      ).map((p) => ({ ...p, owner_id: ownerId }));
      if (toInsert.length === 0) {
        setStatusMsg('Todos os modelos prontos já estão carregados!');
        return;
      }
      const { error } = await supabase.from('modelos_evento').insert(toInsert);
      if (error) throw error;
      await onRefresh();
      setStatusMsg(`${toInsert.length} modelos de evento carregados!`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Erro ao carregar modelos.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateTemplate(e: FormEvent) {
    e.preventDefault();
    if (!nome.trim()) return;
    setBusy(true);
    try {
      const tarefas_padrao = tarefasText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .map((titulo) => ({ titulo, prazo: '' }));

      const cronograma_padrao = cronogramaText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .map((line) => {
          const [horario, ...rest] = line.split('-');
          const titulo = rest.join('-').trim() || line;
          return {
            horario: rest.length > 0 ? horario.trim() : '18:00',
            titulo,
            descricao: '',
          };
        });

      const { error } = await supabase.from('modelos_evento').insert({
        nome: nome.trim(),
        tarefas_padrao,
        cronograma_padrao,
        owner_id: ownerId,
      });
      if (error) throw error;
      setNome('');
      setTarefasText('');
      setCronogramaText('');
      await onRefresh();
      setStatusMsg('Modelo de evento criado!');
    } finally {
      setBusy(false);
    }
  }

  async function handleApplyTemplate(modelo: ModeloEvento) {
    const destId = targetEventoId || eventos[0]?.id || '';
    const destEvent = eventos.find((e) => e.id === destId);
    if (!destId) {
      setStatusMsg('Cadastre pelo menos um evento antes de aplicar o modelo.');
      return;
    }
    if (
      !window.confirm(
        `Aplicar o modelo "${modelo.nome}" no evento de "${destEvent?.nomes_noivos || 'Casal'}"? Isso adicionará as tarefas padrão e os horários ao evento.`
      )
    ) {
      return;
    }

    setBusy(true);
    setStatusMsg('');
    try {
      const tasksPayload = (modelo.tarefas_padrao ?? []).map((t) =>
        typeof t === 'string'
          ? { titulo: t, prazo: '', concluida: false, evento_id: destId }
          : { titulo: t.titulo, prazo: t.prazo || '', concluida: false, evento_id: destId }
      );
      if (tasksPayload.length > 0) {
        const { error: tErr } = await supabase
          .from('tarefas_casal')
          .insert(tasksPayload);
        if (tErr) throw tErr;
      }

      const schedulePayload = (modelo.cronograma_padrao ?? []).map((c, idx) => ({
        horario: c.horario || '18:00',
        titulo: c.titulo,
        descricao: c.descricao || '',
        ordem: idx + 1,
        evento_id: destId,
      }));
      if (schedulePayload.length > 0) {
        const { error: cErr } = await supabase
          .from('cronograma')
          .insert(schedulePayload);
        if (cErr) throw cErr;
      }

      await onRefresh();
      setStatusMsg(
        `Modelo "${modelo.nome}" aplicado em ${destEvent?.nomes_noivos}! (${tasksPayload.length} tarefas e ${schedulePayload.length} horários adicionados)`
      );
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : 'Erro ao aplicar modelo.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(modelo: ModeloEvento) {
    if (!window.confirm(`Excluir modelo "${modelo.nome}"?`)) return;
    setBusy(true);
    try {
      await supabase.from('modelos_evento').delete().eq('id', modelo.id);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-hairline bg-card p-6 shadow-editorial sm:flex-row sm:items-center">
        <div>
          <p className="micro-label">BIBLIOTECA DA ASSESSORIA</p>
          <h2 className="font-editorial mt-1 flex items-center gap-2 text-2xl font-medium italic text-ink">
            <Layers className="h-5 w-5 text-olive" />
            Modelos de Evento ({modelos.length})
          </h2>
          <p className="mt-1 text-xs text-warmgray">
            Aplique roteiros e checklists completos com 1 clique ao iniciar um novo
            evento.
          </p>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={handleLoadPresets}
          className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-olive px-5 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-white hover:bg-olive-hover disabled:opacity-60"
        >
          <Sparkles className="h-4 w-4" />
          Carregar Modelos Prontos
        </button>
      </div>

      {eventos.length > 0 && (
        <div className="flex flex-col gap-2 rounded-2xl border border-hairline bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <span className="micro-label">EVENTO DE DESTINO AO APLICAR MODELO:</span>
          <select
            value={targetEventoId || eventos[0]?.id || ''}
            onChange={(e) => setTargetEventoId(e.target.value)}
            className="rounded-xl border border-hairline bg-paper px-3.5 py-2 text-xs font-semibold text-ink focus:border-olive focus:outline-none sm:min-w-[260px]"
          >
            {eventos.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.nomes_noivos} ({ev.data_evento || ev.slug})
              </option>
            ))}
          </select>
        </div>
      )}

      {statusMsg && (
        <div className="flex items-center justify-between rounded-2xl border border-olive/30 bg-olive-soft px-4 py-3 text-xs font-medium text-olive">
          <span className="flex items-center gap-1.5">
            <Check className="h-4 w-4" />
            {statusMsg}
          </span>
          <button type="button" onClick={() => setStatusMsg('')}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Lista de modelos */}
      {modelos.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {modelos.map((m) => (
            <div
              key={m.id}
              className="flex flex-col justify-between rounded-3xl border border-hairline bg-card p-5 shadow-editorial"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-editorial text-2xl font-medium italic text-ink">
                    {m.nome}
                  </h3>
                  <button
                    type="button"
                    onClick={() => handleDelete(m)}
                    className="text-warmgray hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <p className="mt-2 text-xs text-warmgray">
                  <strong>{(m.tarefas_padrao ?? []).length}</strong> tarefas padrão ·{' '}
                  <strong>{(m.cronograma_padrao ?? []).length}</strong> momentos no
                  roteiro
                </p>

                <ul className="mt-3 space-y-1 border-t border-hairline pt-3 text-[11px] text-ink">
                  {(m.cronograma_padrao ?? []).slice(0, 4).map((c, idx) => (
                    <li key={idx} className="truncate">
                      <span className="font-semibold text-olive">{c.horario}</span> —{' '}
                      {c.titulo}
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() => handleApplyTemplate(m)}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-olive-soft py-2.5 text-xs font-semibold text-olive transition hover:bg-olive hover:text-white"
              >
                <CopyCheck className="h-4 w-4" />
                Aplicar Modelo ao Evento
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Criar novo modelo personalizado */}
      <form
        onSubmit={handleCreateTemplate}
        className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial"
      >
        <p className="micro-label">CRIAR MODELO PERSONALIZADO</p>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="micro-label block">Nome do Modelo</label>
            <input
              type="text"
              required
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex.: Mini Wedding na Praia"
              className="mt-1 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="micro-label block">
              Tarefas Padrão (uma por linha)
            </label>
            <textarea
              rows={4}
              value={tarefasText}
              onChange={(e) => setTarefasText(e.target.value)}
              placeholder={'Confirmar som na praia\nAlinhar plano B de chuva...'}
              className="mt-1 w-full rounded-2xl border border-hairline bg-paper/60 p-3 text-sm"
            />
          </div>

          <div>
            <label className="micro-label block">
              Roteiro Padrão (ex.: 16:30 - Cerimônia)
            </label>
            <textarea
              rows={4}
              value={cronogramaText}
              onChange={(e) => setCronogramaText(e.target.value)}
              placeholder={'16:30 - Chegada dos convidados\n17:00 - Cerimônia ao pôr do sol'}
              className="mt-1 w-full rounded-2xl border border-hairline bg-paper/60 p-3 text-sm"
            />
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-2xl bg-ink px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-olive"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Salvar Novo Modelo
          </button>
        </div>
      </form>
    </div>
  );
}
