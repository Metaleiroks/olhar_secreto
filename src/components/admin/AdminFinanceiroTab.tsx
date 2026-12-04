import { useState, type FormEvent } from 'react';
import {
  Check,
  CreditCard,
  Loader2,
  MessageCircle,
  Pencil,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import type {
  ConfiguracaoCasamento,
  Fornecedor,
  PagamentoParcela,
  StatusPagamentoFornecedor,
  StatusPagamentoParcela,
} from '../../types/database';
import {
  buildWhatsappUrl,
  formatCurrencyBRL,
  supabase,
} from '../../lib/supabase';

interface AdminFinanceiroTabProps {
  eventoId: string;
  config: ConfiguracaoCasamento;
  fornecedores: Fornecedor[];
  pagamentos: PagamentoParcela[];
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

const PARCEL_STATUSES: StatusPagamentoParcela[] = ['Pendente', 'Pago', 'Atrasado'];

export function AdminFinanceiroTab({
  eventoId,
  config,
  fornecedores,
  pagamentos,
  onConfigSaved,
  onRefresh,
}: AdminFinanceiroTabProps) {
  const [orcamentoInput, setOrcamentoInput] = useState(
    Number(config.orcamento_total) || 50000
  );
  const [budgetSaved, setBudgetSaved] = useState(false);

  // Fornecedores
  const [editingSupplier, setEditingSupplier] = useState<Fornecedor | null>(null);
  const [supNome, setSupNome] = useState('');
  const [supCat, setSupCat] = useState(SUPPLIER_CATEGORIES[0]);
  const [supTel, setSupTel] = useState('');
  const [supValor, setSupValor] = useState(0);
  const [supStatus, setSupStatus] = useState<StatusPagamentoFornecedor>('Pendente');
  const [supObs, setSupObs] = useState('');

  // Pagamentos (parcelas)
  const [pagDesc, setPagDesc] = useState('');
  const [pagForn, setPagForn] = useState('');
  const [pagValor, setPagValor] = useState(0);
  const [pagVenc, setPagVenc] = useState('');
  const [pagStatus, setPagStatus] = useState<StatusPagamentoParcela>('Pendente');

  const [busy, setBusy] = useState(false);

  // Cálculos integrados (Fornecedores + Pagamentos)
  const totalContratado = fornecedores.reduce(
    (sum, f) => sum + (Number(f.valor_contrato) || 0),
    0
  );
  const parcelasPagas = pagamentos
    .filter((p) => p.status === 'Pago')
    .reduce((sum, p) => sum + (Number(p.valor) || 0), 0);
  const parcelasPendentes = pagamentos
    .filter((p) => p.status !== 'Pago')
    .reduce((sum, p) => sum + (Number(p.valor) || 0), 0);
  const fornecedoresQuitados = fornecedores
    .filter((f) => f.status_pagamento === 'Pago')
    .reduce((sum, f) => sum + (Number(f.valor_contrato) || 0), 0);

  // Evita contagem dupla: se houver parcelas registradas, considera parcelas pagas + fornecedores marcados Pago sem parcelas ou exibe ambos com clareza
  const totalPago =
    pagamentos.length > 0 ? Math.max(parcelasPagas, fornecedoresQuitados) : fornecedoresQuitados;
  const faltaPagar = Math.max(0, totalContratado - totalPago);
  const orcamentoTotal = Number(config.orcamento_total) || 0;
  const pctPago =
    totalContratado > 0
      ? Math.min(100, Math.round((totalPago / totalContratado) * 100))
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
      setBudgetSaved(true);
      window.setTimeout(() => setBudgetSaved(false), 2500);
    } finally {
      setBusy(false);
    }
  }

  function resetSupplierForm() {
    setEditingSupplier(null);
    setSupNome('');
    setSupCat(SUPPLIER_CATEGORIES[0]);
    setSupTel('');
    setSupValor(0);
    setSupStatus('Pendente');
    setSupObs('');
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
        await supabase
          .from('fornecedores')
          .insert({ ...payload, evento_id: eventoId });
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

  async function handleCreatePagamento(e: FormEvent) {
    e.preventDefault();
    if (!pagDesc.trim()) return;
    setBusy(true);
    try {
      const { error } = await supabase.from('pagamentos').insert({
        descricao: pagDesc.trim(),
        fornecedor_nome: pagForn.trim(),
        valor: Number(pagValor) || 0,
        data_vencimento: pagVenc.trim(),
        status: pagStatus,
        evento_id: eventoId,
      });
      if (error) throw error;
      setPagDesc('');
      setPagForn('');
      setPagValor(0);
      setPagVenc('');
      setPagStatus('Pendente');
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleChangePagamentoStatus(
    p: PagamentoParcela,
    nextStatus: StatusPagamentoParcela
  ) {
    setBusy(true);
    try {
      await supabase
        .from('pagamentos')
        .update({ status: nextStatus })
        .eq('id', p.id);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleDeletePagamento(p: PagamentoParcela) {
    if (!window.confirm(`Excluir parcela "${p.descricao}"?`)) return;
    setBusy(true);
    try {
      await supabase.from('pagamentos').delete().eq('id', p.id);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Resumo Financeiro Integrado */}
      <div className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial">
        <div className="flex flex-col justify-between gap-4 border-b border-hairline pb-4 sm:flex-row sm:items-end">
          <div>
            <p className="micro-label">GESTÃO FINANCEIRA INTEGRADA</p>
            <h2 className="font-editorial mt-1 text-2xl font-medium italic text-ink">
              Orçamento, Fornecedores &amp; Parcelas
            </h2>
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
              {budgetSaved ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
              {budgetSaved ? 'Salvo' : 'Salvar'}
            </button>
          </form>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-hairline bg-paper/60 p-4">
            <p className="micro-label">ORÇAMENTO TOTAL</p>
            <p className="font-editorial mt-1 text-2xl text-ink">
              {formatCurrencyBRL(orcamentoTotal)}
            </p>
          </div>
          <div className="rounded-2xl border border-hairline bg-paper/60 p-4">
            <p className="micro-label">CONTRATADO</p>
            <p className="font-editorial mt-1 text-2xl text-ink">
              {formatCurrencyBRL(totalContratado)}
            </p>
          </div>
          <div className="rounded-2xl border border-olive/35 bg-olive-soft/70 p-4">
            <p className="micro-label text-olive">JÁ PAGO</p>
            <p className="font-editorial mt-1 text-2xl text-olive">
              {formatCurrencyBRL(totalPago)}
            </p>
            <p className="text-[11px] text-olive">{pctPago}% quitado</p>
          </div>
          <div className="rounded-2xl border border-hairline bg-paper/60 p-4">
            <p className="micro-label">FALTA PAGAR</p>
            <p className="font-editorial mt-1 text-2xl text-amber-800">
              {formatCurrencyBRL(faltaPagar)}
            </p>
            {pagamentos.length > 0 && (
              <p className="text-[11px] text-warmgray">
                {formatCurrencyBRL(parcelasPendentes)} em parcelas abertas
              </p>
            )}
          </div>
        </div>

        <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-hairline">
          <div
            style={{ width: `${pctPago}%` }}
            className="h-full rounded-full bg-olive transition-all duration-300"
          />
        </div>
      </div>

      {/* Controle de Pagamentos / Parcelas */}
      <div className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial">
        <div className="flex items-center justify-between">
          <div>
            <p className="micro-label">CONTROLE DE PARCELAS (pagamentos)</p>
            <h3 className="font-editorial mt-1 text-2xl font-medium italic text-ink">
              Agenda de Pagamentos ({pagamentos.length})
            </h3>
          </div>
          <CreditCard className="h-5 w-5 text-olive" />
        </div>

        <form
          onSubmit={handleCreatePagamento}
          className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-12"
        >
          <input
            type="text"
            required
            value={pagDesc}
            onChange={(e) => setPagDesc(e.target.value)}
            placeholder="Descrição (ex.: Parcela 2/4 Buffet)"
            className="rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-sm sm:col-span-3"
          />
          <input
            type="text"
            value={pagForn}
            onChange={(e) => setPagForn(e.target.value)}
            placeholder="Fornecedor"
            className="rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-sm sm:col-span-3"
          />
          <input
            type="number"
            min={0}
            step="0.01"
            value={pagValor}
            onChange={(e) => setPagValor(Number(e.target.value))}
            placeholder="Valor R$"
            className="rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-sm sm:col-span-2"
          />
          <input
            type="text"
            value={pagVenc}
            onChange={(e) => setPagVenc(e.target.value)}
            placeholder="Vencimento (10/05/2028)"
            className="rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-sm sm:col-span-2"
          />
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center justify-center gap-1 rounded-xl bg-olive px-3 py-2 text-xs font-semibold uppercase text-white hover:bg-olive-hover sm:col-span-2"
          >
            <Plus className="h-4 w-4" />
            Lançar
          </button>
        </form>

        {pagamentos.length > 0 && (
          <ul className="mt-4 divide-y divide-hairline">
            {pagamentos.map((p) => {
              const cls =
                p.status === 'Pago'
                  ? 'bg-olive-soft text-olive'
                  : p.status === 'Atrasado'
                    ? 'bg-red-50 text-red-700'
                    : 'bg-amber-50 text-amber-800';

              return (
                <li
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                >
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      {p.descricao}{' '}
                      <span className="font-medium text-olive">
                        · {formatCurrencyBRL(p.valor)}
                      </span>
                    </p>
                    <p className="text-warmgray">
                      {p.fornecedor_nome || 'Geral'}
                      {p.data_vencimento ? ` · Venc.: ${p.data_vencimento}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={p.status}
                      onChange={(e) =>
                        handleChangePagamentoStatus(
                          p,
                          e.target.value as StatusPagamentoParcela
                        )
                      }
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold ${cls}`}
                    >
                      {PARCEL_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleDeletePagamento(p)}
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

      {/* Agenda de Fornecedores */}
      <div className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial">
        <div className="flex items-center justify-between">
          <div>
            <p className="micro-label">AGENDA DE FORNECEDORES</p>
            <h3 className="font-editorial mt-1 text-2xl font-medium italic text-ink">
              Contratos &amp; Contatos ({fornecedores.length})
            </h3>
          </div>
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

        <form
          onSubmit={handleSaveSupplier}
          className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3"
        >
          <input
            type="text"
            required
            value={supNome}
            onChange={(e) => setSupNome(e.target.value)}
            placeholder="Nome / Empresa"
            className="rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm"
          />
          <select
            value={supCat}
            onChange={(e) => setSupCat(e.target.value)}
            className="rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm"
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
            className="rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm"
          />
          <input
            type="number"
            min={0}
            step="0.01"
            value={supValor}
            onChange={(e) => setSupValor(Number(e.target.value))}
            placeholder="Valor do contrato (R$)"
            className="rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm"
          />
          <select
            value={supStatus}
            onChange={(e) =>
              setSupStatus(e.target.value as StatusPagamentoFornecedor)
            }
            className="rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm"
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
            placeholder="Observações"
            className="rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm"
          />

          <div className="flex justify-end sm:col-span-3">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-2xl bg-olive px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-white hover:bg-olive-hover"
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
          <ul className="mt-5 divide-y divide-hairline border-t border-hairline">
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

                  <div className="flex items-center gap-2">
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl bg-[#25D366] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1FB857]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSupplier(f);
                        setSupNome(f.nome);
                        setSupCat(f.categoria || SUPPLIER_CATEGORIES[0]);
                        setSupTel(f.telefone || '');
                        setSupValor(Number(f.valor_contrato) || 0);
                        setSupStatus(
                          (f.status_pagamento as StatusPagamentoFornecedor) ||
                            'Pendente'
                        );
                        setSupObs(f.observacoes || '');
                      }}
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
        )}
      </div>
    </div>
  );
}
