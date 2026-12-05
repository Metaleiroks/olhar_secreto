import { useState, type FormEvent } from 'react';
import {
  Calendar,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  MessageCircle,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { LeadEtapa, LeadOrcamento } from '../../types/database';
import { buildWhatsappUrl, formatCurrencyBRL, supabase } from '../../lib/supabase';

interface AdminCrmTabProps {
  ownerId: string;
  slugOrcamento?: string | null;
  leads: LeadOrcamento[];
  onRefresh: () => Promise<void>;
}

const KANBAN_COLUMNS: { id: LeadEtapa; label: string; badgeCls: string }[] = [
  { id: 'novo', label: 'Novo', badgeCls: 'bg-olive-soft text-olive' },
  { id: 'reuniao', label: 'Reunião', badgeCls: 'bg-amber-50 text-amber-800' },
  { id: 'orcamento', label: 'Orçamento', badgeCls: 'bg-sky-50 text-sky-800' },
  { id: 'fechado', label: 'Fechado', badgeCls: 'bg-emerald-50 text-emerald-800' },
  { id: 'perdido', label: 'Perdido', badgeCls: 'bg-paper text-warmgray' },
];

function normalizeStage(raw: string): LeadEtapa {
  const s = (raw || 'novo')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  if (s === 'reuniao') return 'reuniao';
  if (s === 'orcamento') return 'orcamento';
  if (s === 'fechado') return 'fechado';
  if (s === 'perdido') return 'perdido';
  return 'novo';
}

export function AdminCrmTab({
  ownerId,
  slugOrcamento,
  leads,
  onRefresh,
}: AdminCrmTabProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [showNewModal, setShowNewModal] = useState(false);

  const [nomeCliente, setNomeCliente] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [tipoEvento, setTipoEvento] = useState('Casamento');
  const [dataPrevista, setDataPrevista] = useState('');
  const [qtdConvidados, setQtdConvidados] = useState(130);
  const [orcamentoEstimado, setOrcamentoEstimado] = useState(0);
  const [observacoes, setObservacoes] = useState('');

  const [busy, setBusy] = useState(false);

  const quotePath = slugOrcamento
    ? `/orcamento/${slugOrcamento}`
    : '/orcamento';

  async function handleCopyQuoteLink() {
    const url = `${window.location.origin}${quotePath}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // noop
    }
  }

  async function handleCreateLead(e: FormEvent) {
    e.preventDefault();
    if (!nomeCliente.trim()) return;
    setBusy(true);
    try {
      const { error } = await supabase.from('leads_orcamento').insert({
        nome_cliente: nomeCliente.trim(),
        whatsapp: whatsapp.trim(),
        email: email.trim(),
        tipo_evento: tipoEvento,
        data_prevista: dataPrevista.trim(),
        qtd_convidados: Number(qtdConvidados) || 100,
        orcamento_estimado: Number(orcamentoEstimado) || 0,
        observacoes: observacoes.trim(),
        etapa: 'novo',
        owner_id: ownerId,
      });
      if (error) throw error;
      setShowNewModal(false);
      setNomeCliente('');
      setWhatsapp('');
      setEmail('');
      setDataPrevista('');
      setObservacoes('');
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleMoveStage(lead: LeadOrcamento, nextStage: LeadEtapa) {
    setBusy(true);
    try {
      await supabase
        .from('leads_orcamento')
        .update({ etapa: nextStage })
        .eq('id', lead.id);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteLead(lead: LeadOrcamento) {
    if (!window.confirm(`Remover lead "${lead.nome_cliente}"?`)) return;
    setBusy(true);
    try {
      await supabase.from('leads_orcamento').delete().eq('id', lead.id);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Topo CRM */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-hairline bg-card p-6 shadow-editorial sm:flex-row sm:items-center">
        <div>
          <p className="micro-label">CRM KANBAN · NOVOS CLIENTES</p>
          <h2 className="font-editorial mt-1 text-2xl font-medium italic text-ink">
            Funil de Vendas &amp; Orçamentos ({leads.length})
          </h2>
          <p className="mt-1 text-xs text-warmgray">
            Compartilhe o link exclusivo{' '}
            <span className="font-mono">{quotePath}</span> para que interessados
            entrem direto na coluna Novo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyQuoteLink}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-hairline bg-paper px-4 py-2.5 text-xs font-semibold text-ink transition hover:border-olive/50"
          >
            {copiedLink ? (
              <>
                <Check className="h-4 w-4 text-olive" />
                Link copiado!
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 text-olive" />
                Copiar Link de Orçamento
              </>
            )}
          </button>

          <a
            href="/orcamento"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-2xl border border-hairline bg-paper px-3 py-2.5 text-xs font-medium text-ink hover:border-olive/50"
          >
            <ExternalLink className="h-3.5 w-3.5 text-olive" />
            Abrir
          </a>

          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-olive px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-olive-hover"
          >
            <Plus className="h-4 w-4" />
            Novo Lead
          </button>
        </div>
      </div>

      {/* Quadro Kanban */}
      <div className="grid grid-cols-1 gap-4 overflow-x-auto md:grid-cols-3 xl:grid-cols-5">
        {KANBAN_COLUMNS.map((col) => {
          const colLeads = leads.filter(
            (l) => normalizeStage(l.etapa) === col.id
          );

          return (
            <div
              key={col.id}
              className="flex min-h-[320px] flex-col rounded-3xl border border-hairline bg-card/85 p-3.5 shadow-editorial"
            >
              <div className="mb-3 flex items-center justify-between border-b border-hairline pb-2.5">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${col.badgeCls}`}
                >
                  {col.label}
                </span>
                <span className="text-xs font-semibold text-warmgray">
                  {colLeads.length}
                </span>
              </div>

              <div className="flex-1 space-y-2.5">
                {colLeads.length === 0 ? (
                  <p className="py-8 text-center text-xs text-warmgray/75">
                    Sem leads
                  </p>
                ) : (
                  colLeads.map((lead) => {
                    const waUrl = buildWhatsappUrl(
                      lead.whatsapp,
                      `Olá, ${lead.nome_cliente}! Tudo bem? Recebemos seu pedido de orçamento para ${lead.tipo_evento} e adoraríamos conversar sobre o seu evento!`
                    );

                    return (
                      <div
                        key={lead.id}
                        className="rounded-2xl border border-hairline bg-paper/65 p-3.5 shadow-sm"
                      >
                        <div className="flex items-start justify-between gap-1.5">
                          <p className="text-sm font-semibold leading-snug text-ink">
                            {lead.nome_cliente}
                          </p>
                          <button
                            type="button"
                            onClick={() => handleDeleteLead(lead)}
                            className="text-warmgray hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <p className="mt-1 text-[11px] font-medium text-olive">
                          {lead.tipo_evento}
                          {lead.orcamento_estimado > 0
                            ? ` · ${formatCurrencyBRL(lead.orcamento_estimado)}`
                            : ''}
                        </p>

                        <div className="mt-1.5 space-y-0.5 text-[11px] text-warmgray">
                          {lead.data_prevista && (
                            <p className="flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              {lead.data_prevista}
                            </p>
                          )}
                          {lead.qtd_convidados > 0 && (
                            <p className="flex items-center gap-1">
                              <Users className="h-3 w-3" />
                              {lead.qtd_convidados} convidados
                            </p>
                          )}
                        </div>

                        {lead.observacoes && (
                          <p className="mt-2 line-clamp-2 text-[11px] italic text-warmgray">
                            “{lead.observacoes}”
                          </p>
                        )}

                        <div className="mt-3 flex flex-col gap-1.5 border-t border-hairline/80 pt-2.5">
                          <select
                            disabled={busy}
                            value={normalizeStage(lead.etapa)}
                            onChange={(e) =>
                              handleMoveStage(lead, e.target.value as LeadEtapa)
                            }
                            className="w-full rounded-xl border border-hairline bg-white px-2 py-1 text-[11px] font-medium text-ink"
                          >
                            {KANBAN_COLUMNS.map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                Etapa: {opt.label}
                              </option>
                            ))}
                          </select>

                          {waUrl && (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex w-full items-center justify-center gap-1 rounded-xl bg-[#25D366] py-1.5 text-[11px] font-semibold text-white hover:bg-[#1FB857]"
                            >
                              <MessageCircle className="h-3 w-3" />
                              WhatsApp
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal novo lead */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleCreateLead}
            className="w-full max-w-md space-y-3 rounded-3xl border border-hairline bg-card p-6 shadow-editorial-lg"
          >
            <div className="flex items-start justify-between">
              <h3 className="font-editorial text-2xl font-medium italic text-ink">
                Novo Lead no Funil
              </h3>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="rounded-full p-1 text-warmgray hover:bg-paper"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <input
              type="text"
              required
              value={nomeCliente}
              onChange={(e) => setNomeCliente(e.target.value)}
              placeholder="Nome do cliente / casal"
              className="w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="WhatsApp"
                className="rounded-xl border border-hairline bg-paper/60 px-3.5 py-2 text-sm"
              />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="E-mail"
                className="rounded-xl border border-hairline bg-paper/60 px-3.5 py-2 text-sm"
              />
              <select
                value={tipoEvento}
                onChange={(e) => setTipoEvento(e.target.value)}
                className="rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-sm"
              >
                <option value="Casamento">Casamento</option>
                <option value="15 Anos">15 Anos</option>
                <option value="Corporativo">Corporativo</option>
                <option value="Outro">Outro</option>
              </select>
              <input
                type="text"
                value={dataPrevista}
                onChange={(e) => setDataPrevista(e.target.value)}
                placeholder="Data prevista"
                className="rounded-xl border border-hairline bg-paper/60 px-3.5 py-2 text-sm"
              />
              <input
                type="number"
                value={qtdConvidados}
                onChange={(e) => setQtdConvidados(Number(e.target.value))}
                placeholder="Convidados"
                className="rounded-xl border border-hairline bg-paper/60 px-3.5 py-2 text-sm"
              />
              <input
                type="number"
                value={orcamentoEstimado}
                onChange={(e) => setOrcamentoEstimado(Number(e.target.value))}
                placeholder="Orçamento R$"
                className="rounded-xl border border-hairline bg-paper/60 px-3.5 py-2 text-sm"
              />
            </div>
            <textarea
              rows={2}
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              placeholder="Observações"
              className="w-full rounded-xl border border-hairline bg-paper/60 p-3 text-sm"
            />
            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-olive py-3 text-xs font-semibold uppercase tracking-wider text-white"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Adicionar Lead
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
