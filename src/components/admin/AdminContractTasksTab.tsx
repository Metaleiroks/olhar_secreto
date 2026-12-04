import { useState, type FormEvent } from 'react';
import {
  Check,
  CheckSquare,
  FileText,
  Loader2,
  Plus,
  Printer,
  Save,
  Square,
  Trash2,
} from 'lucide-react';
import type { ConfiguracaoCasamento, TarefaCasal } from '../../types/database';
import { formatCurrencyBRL, supabase } from '../../lib/supabase';

interface AdminContractTasksTabProps {
  eventoId: string;
  config: ConfiguracaoCasamento;
  tarefas: TarefaCasal[];
  onConfigSaved: (updated: ConfiguracaoCasamento) => void;
  onRefresh: () => Promise<void>;
}

export function AdminContractTasksTab({
  eventoId,
  config,
  tarefas,
  onConfigSaved,
  onRefresh,
}: AdminContractTasksTabProps) {
  const [contratanteNome, setContratanteNome] = useState(
    config.contratante_nome || ''
  );
  const [contratanteCpf, setContratanteCpf] = useState(
    config.contratante_cpf || ''
  );
  const [contratanteEndereco, setContratanteEndereco] = useState(
    config.contratante_endereco || ''
  );
  const [valorAssessoria, setValorAssessoria] = useState(
    Number(config.valor_assessoria) || 0
  );
  const [formaPagamento, setFormaPagamento] = useState(
    config.forma_pagamento || ''
  );
  const [clausulasExtras, setClausulasExtras] = useState(
    config.clausulas_extras || ''
  );

  const [taskTitle, setTaskTitle] = useState('');
  const [taskPrazo, setTaskPrazo] = useState('');

  const [busy, setBusy] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  const completedCount = tarefas.filter((t) => t.concluida).length;
  const pct =
    tarefas.length > 0 ? Math.round((completedCount / tarefas.length) * 100) : 0;

  async function handleSaveContract(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        contratante_nome: contratanteNome.trim(),
        contratante_cpf: contratanteCpf.trim(),
        contratante_endereco: contratanteEndereco.trim(),
        valor_assessoria: Number(valorAssessoria) || 0,
        forma_pagamento: formaPagamento.trim(),
        clausulas_extras: clausulasExtras.trim(),
      };
      const { data, error } = await supabase
        .from('configuracoes_casamento')
        .update(payload)
        .eq('id', config.id || 1)
        .select()
        .single();
      if (error) throw error;
      onConfigSaved(data as ConfiguracaoCasamento);
      setSavedToast(true);
      window.setTimeout(() => setSavedToast(false), 2500);
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateTask(e: FormEvent) {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    setBusy(true);
    try {
      await supabase.from('tarefas_casal').insert({
        titulo: taskTitle.trim(),
        prazo: taskPrazo.trim(),
        concluida: false,
        evento_id: eventoId,
      });
      setTaskTitle('');
      setTaskPrazo('');
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleTask(t: TarefaCasal) {
    setBusy(true);
    try {
      await supabase
        .from('tarefas_casal')
        .update({ concluida: !t.concluida })
        .eq('id', t.id);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteTask(t: TarefaCasal) {
    if (!window.confirm(`Excluir tarefa "${t.titulo}"?`)) return;
    setBusy(true);
    try {
      await supabase.from('tarefas_casal').delete().eq('id', t.id);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="no-print space-y-6">
        {/* Formulário Dados do Contrato */}
        <form
          onSubmit={handleSaveContract}
          className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial"
        >
          <div className="flex flex-col justify-between gap-4 border-b border-hairline pb-4 sm:flex-row sm:items-center">
            <div>
              <p className="micro-label">CONTRATO DE ASSESSORIA &amp; CERIMONIAL</p>
              <h2 className="font-editorial mt-1 flex items-center gap-2 text-2xl font-medium italic text-ink">
                <FileText className="h-5 w-5 text-olive" />
                Dados para Contrato &amp; Impressão PDF
              </h2>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-ink px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-olive"
            >
              <Printer className="h-4 w-4" />
              Imprimir Contrato (PDF)
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="micro-label block">Nome Completo do(a) Contratante</label>
              <input
                type="text"
                value={contratanteNome}
                onChange={(e) => setContratanteNome(e.target.value)}
                placeholder="Ex.: Vitória Almeida e Luis Santos"
                className="mt-1.5 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="micro-label block">CPF / RG</label>
              <input
                type="text"
                value={contratanteCpf}
                onChange={(e) => setContratanteCpf(e.target.value)}
                placeholder="000.000.000-00"
                className="mt-1.5 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="micro-label block">Endereço Completo</label>
              <input
                type="text"
                value={contratanteEndereco}
                onChange={(e) => setContratanteEndereco(e.target.value)}
                placeholder="Rua, número, bairro, cidade/UF, CEP"
                className="mt-1.5 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="micro-label block">Valor da Assessoria (R$)</label>
              <input
                type="number"
                min={0}
                step="100"
                value={valorAssessoria}
                onChange={(e) => setValorAssessoria(Number(e.target.value))}
                className="mt-1.5 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="micro-label block">Forma de Pagamento</label>
              <input
                type="text"
                value={formaPagamento}
                onChange={(e) => setFormaPagamento(e.target.value)}
                placeholder="Ex.: 30% na assinatura + saldo em 5x via Pix"
                className="mt-1.5 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="micro-label block">Cláusulas Extras / Escopo</label>
              <textarea
                rows={4}
                value={clausulasExtras}
                onChange={(e) => setClausulasExtras(e.target.value)}
                placeholder="Inclua detalhes sobre assessoria completa/final, equipe no dia, horas de cobertura..."
                className="mt-1.5 w-full rounded-2xl border border-hairline bg-paper/60 p-3.5 text-sm"
              />
            </div>
          </div>

          <div className="mt-5 flex items-center justify-end gap-3">
            {savedToast && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-olive">
                <Check className="h-4 w-4" />
                Dados salvos!
              </span>
            )}
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-2xl bg-olive px-5 py-3 text-xs font-semibold uppercase tracking-[0.15em] text-white hover:bg-olive-hover"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Salvar Dados do Contrato
            </button>
          </div>
        </form>

        {/* Checklist de Tarefas */}
        <div className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial">
          <div className="flex items-center justify-between">
            <div>
              <p className="micro-label">CHECKLIST DE PRODUÇÃO</p>
              <h3 className="font-editorial mt-1 text-2xl font-medium italic text-ink">
                Tarefas do Evento ({completedCount}/{tarefas.length} · {pct}%)
              </h3>
            </div>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-hairline">
            <div
              style={{ width: `${pct}%` }}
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
              className="flex-1 rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm"
            />
            <input
              type="text"
              value={taskPrazo}
              onChange={(e) => setTaskPrazo(e.target.value)}
              placeholder="Prazo (ex.: 30 dias antes)"
              className="rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm sm:w-44"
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

          {tarefas.length === 0 ? (
            <p className="py-8 text-center text-sm text-warmgray">
              Nenhuma tarefa adicionada ainda. Você também pode importar tarefas
              prontas na aba &ldquo;Modelos de Evento&rdquo;.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-hairline">
              {tarefas.map((t) => (
                <li
                  key={t.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <button
                    type="button"
                    onClick={() => handleToggleTask(t)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    {t.concluida ? (
                      <CheckSquare className="h-5 w-5 shrink-0 text-olive" />
                    ) : (
                      <Square className="h-5 w-5 shrink-0 text-warmgray" />
                    )}
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium ${
                          t.concluida
                            ? 'text-warmgray line-through'
                            : 'text-ink'
                        }`}
                      >
                        {t.titulo}
                      </p>
                      {t.prazo && (
                        <p className="text-[11px] text-warmgray">
                          Prazo: {t.prazo}
                        </p>
                      )}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteTask(t)}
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

      {/* Contrato A4 pronto para impressão/PDF */}
      <div className="print-only-container bg-white p-10 text-[#2D2628]">
        <div className="mx-auto max-w-[180mm] space-y-5 text-sm leading-relaxed">
          <div className="border-b border-[#D8C3CA] pb-4 text-center">
            {config.logo_url && (
              <img
                src={config.logo_url}
                alt={config.nome_assessoria || 'Assessoria'}
                className="mx-auto mb-2 h-14 w-auto object-contain"
              />
            )}
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#7A6B70]">
              {config.nome_assessoria || 'ASSESSORIA & CERIMONIAL'}
            </p>
            <h1 className="font-editorial mt-1 text-2xl font-semibold">
              CONTRATO DE PRESTAÇÃO DE SERVIÇOS DE ASSESSORIA E CERIMONIAL
            </h1>
          </div>

          <p>
            <strong>CONTRATANTE:</strong> {contratanteNome || '______________________________'}, inscrito(a) no CPF nº{' '}
            {contratanteCpf || '__________________'}, residente em{' '}
            {contratanteEndereco || '________________________________________________'}.
          </p>

          <p>
            <strong>CONTRATADA:</strong>{' '}
            {config.nome_assessoria || 'Assessoria & Cerimonial'}, responsável pela
            organização, coordenação e cerimonial do evento{' '}
            <strong>{config.nomes_noivos}</strong>, previsto para{' '}
            <strong>{config.data_casamento || 'data a definir'}</strong>
            {config.endereco_evento ? ` no local: ${config.endereco_evento}` : ''}.
          </p>

          <div className="space-y-2">
            <h2 className="font-semibold uppercase tracking-wider text-xs text-[#B86B77]">
              1. DO OBJETO E ESCOPO
            </h2>
            <p>
              A CONTRATADA compromete-se a prestar serviços de planejamento, gestão de
              fornecedores, elaboração de cronograma e coordenação integral da equipe no
              dia do evento.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="font-semibold uppercase tracking-wider text-xs text-[#B86B77]">
              2. DO VALOR E FORMA DE PAGAMENTO
            </h2>
            <p>
              Pelos serviços descritos, a CONTRATANTE pagará o valor total de{' '}
              <strong>{formatCurrencyBRL(valorAssessoria)}</strong>. Condições:{' '}
              {formaPagamento || 'A combinar entre as partes.'}
            </p>
          </div>

          {clausulasExtras && (
            <div className="space-y-2">
              <h2 className="font-semibold uppercase tracking-wider text-xs text-[#B86B77]">
                3. CLÁUSULAS ADICIONAIS
              </h2>
              <p className="whitespace-pre-line">{clausulasExtras}</p>
            </div>
          )}

          <div className="pt-12">
            <p className="text-right text-xs text-[#7A6B70]">
              Data: ____ / ____ / ________
            </p>
            <div className="mt-12 grid grid-cols-2 gap-10 text-center text-xs">
              <div>
                <div className="border-t border-[#2D2628] pt-2 font-semibold">
                  {contratanteNome || 'CONTRATANTE'}
                </div>
                <p className="text-[#7A6B70]">CPF: {contratanteCpf || '___.___.___-__'}</p>
              </div>
              <div>
                <div className="border-t border-[#2D2628] pt-2 font-semibold">
                  {config.nome_assessoria || 'ASSESSORIA & CERIMONIAL'}
                </div>
                <p className="text-[#7A6B70]">CONTRATADA</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
