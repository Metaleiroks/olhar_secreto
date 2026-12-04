import { useState, type FormEvent } from 'react';
import {
  Briefcase,
  Check,
  CheckSquare,
  HeartHandshake,
  Loader2,
  MessageCircle,
  Pencil,
  Plus,
  Save,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import type {
  CofreMemoria,
  ConfiguracaoCasamento,
  Fornecedor,
  StatusPagamentoFornecedor,
  TarefaCasal,
} from '../../types/database';
import {
  buildWhatsappUrl,
  deleteMediaFromBucket,
  formatCurrencyBRL,
  supabase,
} from '../../lib/supabase';
import { formatDateTimePt } from '../../lib/ranking';

type BackofficeSection = 'cofre' | 'fornecedores' | 'tarefas';

interface AdminBackofficeTabProps {
  config: ConfiguracaoCasamento;
  memorias: CofreMemoria[];
  fornecedores: Fornecedor[];
  tarefas: TarefaCasal[];
  onConfigSaved: (updated: ConfiguracaoCasamento) => void;
  onRefresh: () => Promise<void>;
}

const SUPPLIER_CATEGORIES = [
  'Buffet',
  'Fotografia & Vídeo',
  'Decoração & Flores',
  'Música / DJ / Banda',
  'Cerimonial',
  'Doces & Bolo',
  'Espaço / Local',
  'Trajes & Beleza',
  'Papelaria & Lembrancinhas',
  'Outros',
];

const PAYMENT_STATUSES: StatusPagamentoFornecedor[] = [
  'Pendente',
  'Parcial',
  'Pago',
];

export function AdminBackofficeTab({
  config,
  memorias,
  fornecedores,
  tarefas,
  onConfigSaved,
  onRefresh,
}: AdminBackofficeTabProps) {
  const [section, setSection] = useState<BackofficeSection>('cofre');
  const [busy, setBusy] = useState(false);

  // Orçamento Total
  const [orcamentoInput, setOrcamentoInput] = useState(
    Number(config.orcamento_total) || 50000
  );
  const [budgetSavedMsg, setBudgetSavedMsg] = useState(false);

  // Estado Fornecedores
  const [editingSupplier, setEditingSupplier] = useState<Fornecedor | null>(null);
  const [supNome, setSupNome] = useState('');
  const [supCat, setSupCat] = useState(SUPPLIER_CATEGORIES[0]);
  const [supTel, setSupTel] = useState('');
  const [supValor, setSupValor] = useState(0);
  const [supStatus, setSupStatus] = useState<StatusPagamentoFornecedor>('Pendente');
  const [supObs, setSupObs] = useState('');

  // Estado Tarefas
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPrazo, setTaskPrazo] = useState('');

  const totalContratos = fornecedores.reduce(
    (sum, f) => sum + (Number(f.valor_contrato) || 0),
    0
  );
  const totalPago = fornecedores
    .filter((f) => f.status_pagamento === 'Pago')
    .reduce((sum, f) => sum + (Number(f.valor_contrato) || 0), 0);
  const faltaPagar = Math.max(0, totalContratos - totalPago);
  const orcamentoTotal = Number(config.orcamento_total) || 0;
  const pctComprometido =
    orcamentoTotal > 0
      ? Math.min(100, Math.round((totalContratos / orcamentoTotal) * 100))
      : 0;
  const pctPago =
    totalContratos > 0
      ? Math.min(100, Math.round((totalPago / totalContratos) * 100))
      : 0;

  async function handleSaveBudget(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { data, error } = await supabase
        .from('configuracoes_casamento')
        .update({ orcamento_total: Number(orcamentoInput) || 0 })
        .eq('id', config.id || 1)
        .select()
        .single();
      if (error) throw error;
      onConfigSaved(data as ConfiguracaoCasamento);
      setBudgetSavedMsg(true);
      window.setTimeout(() => setBudgetSavedMsg(false), 2500);
    } finally {
      setBusy(false);
    }
  }

  const completedTasks = tarefas.filter((t) => t.concluida).length;
  const tasksProgress =
    tarefas.length > 0 ? Math.round((completedTasks / tarefas.length) * 100) : 0;

  // --- Handlers Cofre ---
  async function handleDeleteMemoria(m: CofreMemoria) {
    if (!window.confirm(`Excluir memória de "${m.nome_convidado}"?`)) return;
    setBusy(true);
    try {
      await supabase.from('cofre_memorias').delete().eq('id', m.id);
      if (m.url_audio) {
        await deleteMediaFromBucket(m.url_audio);
      }
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  // --- Handlers Fornecedores ---
  function resetSupplierForm() {
    setEditingSupplier(null);
    setSupNome('');
    setSupCat(SUPPLIER_CATEGORIES[0]);
    setSupTel('');
    setSupValor(0);
    setSupStatus('Pendente');
    setSupObs('');
  }

  function startEditSupplier(f: Fornecedor) {
    setEditingSupplier(f);
    setSupNome(f.nome);
    setSupCat(f.categoria || SUPPLIER_CATEGORIES[0]);
    setSupTel(f.telefone || '');
    setSupValor(Number(f.valor_contrato) || 0);
    setSupStatus((f.status_pagamento as StatusPagamentoFornecedor) || 'Pendente');
    setSupObs(f.observacoes || '');
  }

  async function handleSaveSupplier(e: FormEvent) {
    e.preventDefault();
    if (!supNome.trim()) return;
    setBusy(true);
    try {
      const payload = {
        nome: supNome.trim(),
        categoria: supCat,
        telefone: supTel.trim(),
        valor_contrato: Number(supValor) || 0,
        status_pagamento: supStatus,
        observacoes: supObs.trim(),
      };
      if (editingSupplier) {
        await supabase
          .from('fornecedores')
          .update(payload)
          .eq('id', editingSupplier.id);
      } else {
        await supabase.from('fornecedores').insert(payload);
      }
      resetSupplierForm();
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteSupplier(f: Fornecedor) {
    if (!window.confirm(`Excluir fornecedor "${f.nome}"?`)) return;
    setBusy(true);
    try {
      await supabase.from('fornecedores').delete().eq('id', f.id);
      if (editingSupplier?.id === f.id) resetSupplierForm();
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  // --- Handlers Tarefas ---
  async function handleCreateTask(e: FormEvent) {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    setBusy(true);
    try {
      await supabase.from('tarefas_casal').insert({
        titulo: taskTitle.trim(),
        prazo: taskPrazo.trim(),
        concluida: false,
      });
      setTaskTitle('');
      setTaskPrazo('');
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleTask(task: TarefaCasal) {
    setBusy(true);
    try {
      await supabase
        .from('tarefas_casal')
        .update({ concluida: !task.concluida })
        .eq('id', task.id);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteTask(task: TarefaCasal) {
    if (!window.confirm(`Excluir tarefa "${task.titulo}"?`)) return;
    setBusy(true);
    try {
      await supabase.from('tarefas_casal').delete().eq('id', task.id);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Banner exclusivo do casal + Sub-navegação */}
      <div className="rounded-3xl border border-olive/30 bg-card p-6 shadow-editorial">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="micro-label text-olive">
              ÁREA EXCLUSIVA DOS NOIVOS (OCULTA PARA CERIMONIALISTA)
            </p>
            <h2 className="font-editorial mt-1 text-2xl font-medium italic text-ink">
              Backoffice Privado do Casal
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                {
                  id: 'cofre',
                  label: `Cofre de Memórias (${memorias.length})`,
                  icon: HeartHandshake,
                },
                {
                  id: 'fornecedores',
                  label: `Fornecedores (${fornecedores.length})`,
                  icon: Briefcase,
                },
                {
                  id: 'tarefas',
                  label: `Checklist (${completedTasks}/${tarefas.length})`,
                  icon: CheckSquare,
                },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-semibold transition ${
                    active
                      ? 'bg-olive text-white shadow-sm'
                      : 'border border-hairline bg-paper/70 text-warmgray hover:text-ink'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Sub-seção 1: Cofre de Memórias */}
      {section === 'cofre' && (
        <div className="space-y-4">
          {memorias.length === 0 ? (
            <div className="rounded-3xl border border-hairline bg-card p-10 text-center shadow-editorial">
              <HeartHandshake className="mx-auto h-7 w-7 text-olive" />
              <p className="font-editorial mt-3 text-2xl italic text-ink">
                O cofre ainda está vazio
              </p>
              <p className="mt-1 text-sm text-warmgray">
                Cartas e áudios enviados pelos convidados em /recados aparecerão
                aqui exclusivamente para vocês.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {memorias.map((m) => (
                <article
                  key={m.id}
                  className="flex flex-col justify-between rounded-3xl border border-hairline bg-card p-5 shadow-editorial"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-ink">
                          {m.nome_convidado}
                        </p>
                        <p className="text-[11px] text-warmgray">
                          {formatDateTimePt(m.criado_em)}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDeleteMemoria(m)}
                        className="rounded-lg p-1.5 text-warmgray hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    {m.mensagem && (
                      <p className="font-editorial mt-3 rounded-2xl border border-hairline bg-paper/55 p-4 text-lg italic leading-relaxed text-ink">
                        “{m.mensagem}”
                      </p>
                    )}
                  </div>

                  {m.url_audio && (
                    <div className="mt-4 rounded-2xl border border-hairline bg-paper/70 p-3">
                      <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-olive">
                        <Volume2 className="h-3.5 w-3.5" />
                        Mensagem de voz
                      </p>
                      <audio controls src={m.url_audio} className="w-full" />
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Sub-seção 2: Agenda de Fornecedores + Painel Financeiro */}
      {section === 'fornecedores' && (
        <div className="space-y-6">
          {/* Painel Financeiro / Orçamento */}
          <div className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial">
            <div className="flex flex-col justify-between gap-4 border-b border-hairline pb-4 sm:flex-row sm:items-end">
              <div>
                <p className="micro-label">PAINEL FINANCEIRO &amp; ORÇAMENTO</p>
                <h3 className="font-editorial mt-1 text-2xl font-medium italic text-ink">
                  Controle Financeiro do Casamento
                </h3>
              </div>

              <form onSubmit={handleSaveBudget} className="flex items-end gap-2">
                <div>
                  <label className="micro-label block">Orçamento Total (R$)</label>
                  <input
                    type="number"
                    min={0}
                    step="100"
                    value={orcamentoInput}
                    onChange={(e) => setOrcamentoInput(Number(e.target.value))}
                    className="mt-1 w-36 rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-sm font-semibold text-ink focus:border-olive focus:bg-white focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-olive px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-olive-hover"
                >
                  {budgetSavedMsg ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  {budgetSavedMsg ? 'Salvo' : 'Salvar'}
                </button>
              </form>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-hairline bg-paper/55 p-4">
                <p className="micro-label">ORÇAMENTO TOTAL</p>
                <p className="font-editorial mt-1 text-2xl text-ink">
                  {formatCurrencyBRL(orcamentoTotal)}
                </p>
              </div>
              <div className="rounded-2xl border border-hairline bg-paper/55 p-4">
                <p className="micro-label">TOTAL CONTRATADO</p>
                <p className="font-editorial mt-1 text-2xl text-ink">
                  {formatCurrencyBRL(totalContratos)}
                </p>
                <p className="text-[11px] text-warmgray">
                  {pctComprometido}% do orçamento
                </p>
              </div>
              <div className="rounded-2xl border border-olive/35 bg-olive-soft/60 p-4">
                <p className="micro-label text-olive">JÁ PAGO</p>
                <p className="font-editorial mt-1 text-2xl text-olive">
                  {formatCurrencyBRL(totalPago)}
                </p>
                <p className="text-[11px] text-olive">
                  {pctPago}% do contratado
                </p>
              </div>
              <div className="rounded-2xl border border-hairline bg-paper/55 p-4">
                <p className="micro-label">FALTA PAGAR</p>
                <p className="font-editorial mt-1 text-2xl text-amber-800">
                  {formatCurrencyBRL(faltaPagar)}
                </p>
              </div>
            </div>

            <div className="mt-4">
              <div className="mb-1 flex justify-between text-[11px] text-warmgray">
                <span>Progresso de quitação dos contratos</span>
                <span>{pctPago}% pago</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-hairline">
                <div
                  style={{ width: `${pctPago}%` }}
                  className="h-full rounded-full bg-olive transition-all duration-300"
                />
              </div>
            </div>
          </div>

          <form
            onSubmit={handleSaveSupplier}
            className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial"
          >
            <div className="flex items-center justify-between">
              <p className="micro-label">
                {editingSupplier ? 'EDITAR FORNECEDOR' : 'NOVO FORNECEDOR'}
              </p>
              {editingSupplier && (
                <button
                  type="button"
                  onClick={resetSupplierForm}
                  className="text-xs text-warmgray hover:text-ink"
                >
                  Cancelar edição
                </button>
              )}
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                type="text"
                required
                value={supNome}
                onChange={(e) => setSupNome(e.target.value)}
                placeholder="Nome / Empresa"
                className="rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
              />
              <select
                value={supCat}
                onChange={(e) => setSupCat(e.target.value)}
                className="rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
              >
                {SUPPLIER_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={supTel}
                onChange={(e) => setSupTel(e.target.value)}
                placeholder="Telefone / WhatsApp"
                className="rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
              />
              <input
                type="number"
                min={0}
                step="0.01"
                value={supValor}
                onChange={(e) => setSupValor(Number(e.target.value))}
                placeholder="Valor do contrato (R$)"
                className="rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
              />
              <select
                value={supStatus}
                onChange={(e) =>
                  setSupStatus(e.target.value as StatusPagamentoFornecedor)
                }
                className="rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
              >
                {PAYMENT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    Pagamento: {st}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={supObs}
                onChange={(e) => setSupObs(e.target.value)}
                placeholder="Observações (parcelas, horário, etc.)"
                className="rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
              />
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-2xl bg-olive px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.15em] text-white hover:bg-olive-hover"
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : editingSupplier ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                {editingSupplier ? 'Salvar Fornecedor' : 'Adicionar Fornecedor'}
              </button>
            </div>
          </form>

          {fornecedores.length > 0 && (
            <div className="rounded-3xl border border-hairline bg-card p-5 shadow-editorial">
              <ul className="divide-y divide-hairline">
                {fornecedores.map((f) => {
                  const waUrl = buildWhatsappUrl(f.telefone);
                  const badgeCls =
                    f.status_pagamento === 'Pago'
                      ? 'bg-olive-soft text-olive'
                      : f.status_pagamento === 'Parcial'
                        ? 'bg-amber-50 text-amber-800'
                        : 'bg-paper text-warmgray';

                  return (
                    <li
                      key={f.id}
                      className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-paper px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-warmgray">
                            {f.categoria}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${badgeCls}`}
                          >
                            {f.status_pagamento}
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-semibold text-ink">
                          {f.nome} —{' '}
                          <span className="text-olive">
                            {formatCurrencyBRL(f.valor_contrato)}
                          </span>
                        </p>
                        {f.observacoes && (
                          <p className="text-xs text-warmgray">{f.observacoes}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {waUrl && (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-xl bg-olive-soft px-3 py-1.5 text-xs font-semibold text-olive transition hover:bg-olive hover:text-white"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            WhatsApp
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => startEditSupplier(f)}
                          className="rounded-lg p-1.5 text-warmgray hover:bg-paper hover:text-ink"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSupplier(f)}
                          className="rounded-lg p-1.5 text-warmgray hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Sub-seção 3: Checklist de Tarefas */}
      {section === 'tarefas' && (
        <div className="space-y-5">
          <div className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial">
            <div className="flex items-center justify-between">
              <div>
                <p className="micro-label">PROGRESSO DO CASAMENTO</p>
                <h3 className="font-editorial mt-1 text-2xl font-medium italic text-ink">
                  {completedTasks} de {tarefas.length} tarefas concluídas ({tasksProgress}%)
                </h3>
              </div>
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-hairline">
              <div
                style={{ width: `${tasksProgress}%` }}
                className="h-full rounded-full bg-olive transition-all duration-300"
              />
            </div>

            <form
              onSubmit={handleCreateTask}
              className="mt-5 flex flex-col gap-2.5 sm:flex-row"
            >
              <input
                type="text"
                required
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="Nova tarefa (ex.: Confirmar prova do vestido)"
                className="flex-1 rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
              />
              <input
                type="text"
                value={taskPrazo}
                onChange={(e) => setTaskPrazo(e.target.value)}
                placeholder="Prazo (ex.: Fev/2028)"
                className="rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none sm:w-44"
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-olive px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-olive-hover"
              >
                <Plus className="h-4 w-4" />
                Adicionar
              </button>
            </form>
          </div>

          <div className="rounded-3xl border border-hairline bg-card p-5 shadow-editorial">
            {tarefas.length === 0 ? (
              <p className="py-8 text-center text-sm text-warmgray">
                Nenhuma tarefa criada ainda.
              </p>
            ) : (
              <ul className="divide-y divide-hairline">
                {tarefas.map((task) => (
                  <li
                    key={task.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleTask(task)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      {task.concluida ? (
                        <CheckSquare className="h-5 w-5 shrink-0 text-olive" />
                      ) : (
                        <Square className="h-5 w-5 shrink-0 text-warmgray" />
                      )}
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-medium ${
                            task.concluida
                              ? 'text-warmgray line-through'
                              : 'text-ink'
                          }`}
                        >
                          {task.titulo}
                        </p>
                        {task.prazo && (
                          <p className="text-[11px] text-warmgray">
                            Prazo: {task.prazo}
                          </p>
                        )}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteTask(task)}
                      className="rounded-lg p-1.5 text-warmgray hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
