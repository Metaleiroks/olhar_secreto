import { useMemo, useState, type FormEvent } from 'react';
import {
  Award,
  BarChart3,
  Camera,
  Check,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  Printer,
  Save,
  Settings2,
  UserCheck,
  Users,
  Wifi,
} from 'lucide-react';
import type {
  AdminRole,
  Cartao,
  ConfiguracaoCasamento,
  Convidado,
  CronogramaItem,
  Envio,
  Evento,
  Fornecedor,
  Mesa,
  Missao,
  PagamentoParcela,
  RankingAgente,
  TemaCorKey,
} from '../../types/database';
import { normalizeEvento } from '../../lib/eventoScope';
import { EVENT_THEME_LIST, resolveEventThemeKey } from '../../lib/eventThemes';
import { formatCurrencyBRL, supabase } from '../../lib/supabase';

type ReportKind = 'convidados' | 'cronograma' | 'financeiro';

interface AdminOverviewTabProps {
  role: AdminRole;
  evento: Evento;
  config: ConfiguracaoCasamento;
  cartoes: Cartao[];
  missoes: Missao[];
  envios: Envio[];
  convidados: Convidado[];
  mesas: Mesa[];
  cronograma: CronogramaItem[];
  fornecedores: Fornecedor[];
  pagamentos: PagamentoParcela[];
  ranking: RankingAgente[];
  onConfigSaved: (updated: ConfiguracaoCasamento) => void;
  onEventoSaved?: (updated: Evento) => void;
  onOpenEventSettings?: () => void;
}

export function AdminOverviewTab({
  role,
  evento,
  config,
  cartoes,
  missoes,
  envios,
  convidados,
  mesas,
  cronograma,
  fornecedores,
  pagamentos,
  ranking,
  onConfigSaved,
  onEventoSaved,
  onOpenEventSettings,
}: AdminOverviewTabProps) {
  const [nomesNoivos, setNomesNoivos] = useState(config.nomes_noivos);
  const [dataCasamento, setDataCasamento] = useState(config.data_casamento);
  const [temaCor, setTemaCor] = useState<TemaCorKey>(() =>
    resolveEventThemeKey(evento.tema_cor)
  );
  const [wifiNome, setWifiNome] = useState(config.wifi_nome || '');
  const [wifiSenha, setWifiSenha] = useState(config.wifi_senha || '');
  const [permitirAlbum, setPermitirAlbum] = useState(config.permitir_album_convidados);
  const [permitirVideos, setPermitirVideos] = useState(config.permitir_videos);

  const [activeReport, setActiveReport] = useState<ReportKind | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(
    null
  );

  const activeAgentIds = new Set(envios.map((e) => String(e.cartao_id)));
  const activeAgentsCount = activeAgentIds.size;

  const uniqueCompletedMissions = new Set(
    envios
      .filter((e) => e.missao_id !== null && e.missao_id !== undefined)
      .map((e) => `${e.cartao_id}:${e.missao_id}`)
  ).size;

  // Estatísticas RSVP & Recepção
  const rsvpStats = useMemo(() => {
    let confirmados = 0;
    let pendentes = 0;
    let recusados = 0;
    for (const g of convidados) {
      if (g.status_rsvp === 'Confirmado') confirmados += 1;
      else if (g.status_rsvp === 'Recusado') recusados += 1;
      else pendentes += 1;
    }
    const total = convidados.length;
    const expected = confirmados + pendentes;
    const presentes = convidados.filter(
      (g) => g.status_rsvp !== 'Recusado' && (g.chegou || g.status_presenca === 'Presente')
    ).length;
    return {
      total,
      confirmados,
      pendentes,
      recusados,
      expected,
      presentes,
      pctConfirmados: total > 0 ? Math.round((confirmados / total) * 100) : 0,
      pctPresentes: expected > 0 ? Math.round((presentes / expected) * 100) : 0,
    };
  }, [convidados]);

  // Estatísticas Financeiras
  const finStats = useMemo(() => {
    const orcamento = Number(config.orcamento_total) || 0;
    const contratado = fornecedores.reduce(
      (sum, f) => sum + (Number(f.valor_contrato) || 0),
      0
    );
    const pagosForn = fornecedores
      .filter((f) => f.status_pagamento === 'Pago')
      .reduce((sum, f) => sum + (Number(f.valor_contrato) || 0), 0);
    const pagosParc = pagamentos
      .filter((p) => p.status === 'Pago')
      .reduce((sum, p) => sum + (Number(p.valor) || 0), 0);
    const pago = pagamentos.length > 0 ? Math.max(pagosParc, pagosForn) : pagosForn;
    const pctPago = contratado > 0 ? Math.min(100, Math.round((pago / contratado) * 100)) : 0;
    return { orcamento, contratado, pago, pctPago };
  }, [config.orcamento_total, fornecedores, pagamentos]);

  const missionEngagementPct =
    cartoes.length > 0
      ? Math.round((activeAgentsCount / cartoes.length) * 100)
      : 0;

  const mesaMap = useMemo(() => {
    const map = new Map<string, Mesa>();
    for (const m of mesas) map.set(m.id, m);
    return map;
  }, [mesas]);

  function handlePrintReport(kind: ReportKind) {
    setActiveReport(kind);
    window.setTimeout(() => window.print(), 100);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);

    const cleanNames = nomesNoivos.trim();
    if (!cleanNames) {
      setFeedback({ type: 'err', msg: 'Informe os nomes dos noivos.' });
      return;
    }

    setSaving(true);
    try {
      const { data: evData, error: evErr } = await supabase
        .from('eventos')
        .update({
          nomes_noivos: cleanNames,
          data_evento: dataCasamento.trim(),
          tema_cor: temaCor,
        })
        .eq('id', evento.id)
        .select()
        .maybeSingle();

      if (evErr) throw new Error(evErr.message);
      if (evData && onEventoSaved) {
        onEventoSaved(normalizeEvento(evData as Record<string, unknown>));
      }

      const payload = {
        nomes_noivos: cleanNames,
        data_casamento: dataCasamento.trim(),
        wifi_nome: wifiNome.trim(),
        wifi_senha: wifiSenha.trim(),
        permitir_album_convidados: permitirAlbum,
        permitir_videos: permitirVideos,
      };

      const { data, error } = await supabase
        .from('configuracoes_casamento')
        .update(payload)
        .eq('id', config.id || 1)
        .select()
        .maybeSingle();

      if (error) throw new Error(error.message);
      if (data) onConfigSaved(data as ConfiguracaoCasamento);
      setFeedback({ type: 'ok', msg: 'Configurações do evento salvas com sucesso!' });
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Erro ao salvar configurações.',
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="no-print space-y-6">
        {/* Métricas Rápidas */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-olive/35 bg-olive-soft/75 p-5 shadow-editorial">
            <div className="flex items-center justify-between">
              <span className="micro-label text-olive">PRESENÇA NO DIA</span>
              <UserCheck className="h-4 w-4 text-olive" />
            </div>
            <p className="font-editorial mt-2 text-3xl font-medium text-ink">
              {rsvpStats.presentes}{' '}
              <span className="text-xl text-warmgray">/ {rsvpStats.expected}</span>
            </p>
            <p className="mt-1 text-xs font-medium text-olive">
              {rsvpStats.presentes} de {rsvpStats.expected} presentes ({rsvpStats.pctPresentes}%)
            </p>
          </div>

          <div className="rounded-2xl border border-hairline bg-card p-5 shadow-editorial">
            <div className="flex items-center justify-between">
              <span className="micro-label">FOTOS E VÍDEOS</span>
              <Camera className="h-4 w-4 text-olive" />
            </div>
            <p className="font-editorial mt-2 text-4xl font-medium text-ink">
              {envios.length}
            </p>
            <p className="mt-1 text-xs text-warmgray">
              lembranças no álbum coletivo
            </p>
          </div>

          <div className="rounded-2xl border border-hairline bg-card p-5 shadow-editorial">
            <div className="flex items-center justify-between">
              <span className="micro-label">AGENTES ATIVOS</span>
              <Users className="h-4 w-4 text-olive" />
            </div>
            <p className="font-editorial mt-2 text-4xl font-medium text-ink">
              {activeAgentsCount}
              <span className="text-xl text-warmgray"> / {cartoes.length}</span>
            </p>
            <p className="mt-1 text-xs text-warmgray">
              {missionEngagementPct}% de engajamento
            </p>
          </div>

          <div className="rounded-2xl border border-hairline bg-card p-5 shadow-editorial">
            <div className="flex items-center justify-between">
              <span className="micro-label">MISSÕES CONCLUÍDAS</span>
              <CheckCircle2 className="h-4 w-4 text-olive" />
            </div>
            <p className="font-editorial mt-2 text-4xl font-medium text-ink">
              {uniqueCompletedMissions}
            </p>
            <p className="mt-1 text-xs text-warmgray">
              {missoes.filter((m) => m.ativa).length} missões ativas no catálogo
            </p>
          </div>
        </div>

        {/* Gráficos Visuais + Relatórios PDF */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Painel de Barras Visuais */}
          <div className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial lg:col-span-2">
            <div className="flex items-center justify-between border-b border-hairline pb-3">
              <div>
                <p className="micro-label">ESTATÍSTICAS DO EVENTO</p>
                <h2 className="font-editorial mt-0.5 text-2xl font-medium italic text-ink">
                  Saúde &amp; Progresso em Tempo Real
                </h2>
              </div>
              <BarChart3 className="h-5 w-5 text-olive" />
            </div>

            <div className="mt-5 space-y-4">
              {/* RSVP */}
              <div>
                <div className="mb-1.5 flex justify-between text-xs">
                  <span className="font-semibold text-ink">
                    RSVP: Confirmados ({rsvpStats.confirmados}) vs Pendentes (
                    {rsvpStats.pendentes}) vs Recusados ({rsvpStats.recusados})
                  </span>
                  <span className="font-semibold text-olive">
                    {rsvpStats.pctConfirmados}% confirmados
                  </span>
                </div>
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-hairline">
                  {rsvpStats.total > 0 && (
                    <>
                      <div
                        style={{
                          width: `${(rsvpStats.confirmados / rsvpStats.total) * 100}%`,
                        }}
                        className="bg-olive"
                      />
                      <div
                        style={{
                          width: `${(rsvpStats.pendentes / rsvpStats.total) * 100}%`,
                        }}
                        className="bg-amber-300"
                      />
                      <div
                        style={{
                          width: `${(rsvpStats.recusados / rsvpStats.total) * 100}%`,
                        }}
                        className="bg-red-300"
                      />
                    </>
                  )}
                </div>
              </div>

              {/* Presença na recepção */}
              <div>
                <div className="mb-1.5 flex justify-between text-xs">
                  <span className="font-semibold text-ink">
                    Check-in na Recepção ({rsvpStats.presentes} / {rsvpStats.expected})
                  </span>
                  <span className="font-semibold text-olive">
                    {rsvpStats.pctPresentes}%
                  </span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-hairline">
                  <div
                    style={{ width: `${rsvpStats.pctPresentes}%` }}
                    className="h-full rounded-full bg-olive transition-all duration-300"
                  />
                </div>
              </div>

              {/* Financeiro */}
              {role === 'noivos' || role === 'cerimonialista' || role === 'assistente' ? (
                <div>
                  <div className="mb-1.5 flex justify-between text-xs">
                    <span className="font-semibold text-ink">
                      Financeiro: Pago ({formatCurrencyBRL(finStats.pago)}) de{' '}
                      {formatCurrencyBRL(finStats.contratado)} contratado
                    </span>
                    <span className="font-semibold text-olive">
                      {finStats.pctPago}%
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-hairline">
                    <div
                      style={{ width: `${finStats.pctPago}%` }}
                      className="h-full rounded-full bg-olive transition-all duration-300"
                    />
                  </div>
                </div>
              ) : null}

              {/* Engajamento Missões */}
              <div>
                <div className="mb-1.5 flex justify-between text-xs">
                  <span className="font-semibold text-ink">
                    Engajamento no Jogo ({activeAgentsCount} de {cartoes.length}{' '}
                    cartões ativos)
                  </span>
                  <span className="font-semibold text-olive">
                    {missionEngagementPct}%
                  </span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-hairline">
                  <div
                    style={{ width: `${missionEngagementPct}%` }}
                    className="h-full rounded-full bg-olive transition-all duration-300"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Relatórios PDF */}
          <div className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial">
            <div className="flex items-center justify-between border-b border-hairline pb-3">
              <div>
                <p className="micro-label">EXPORTAÇÃO PARA REUNIÃO</p>
                <h2 className="font-editorial mt-0.5 text-2xl font-medium italic text-ink">
                  Relatórios (PDF)
                </h2>
              </div>
              <FileSpreadsheet className="h-5 w-5 text-olive" />
            </div>

            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                onClick={() => handlePrintReport('convidados')}
                className="flex w-full items-center justify-between rounded-2xl border border-hairline bg-paper/65 px-4 py-3 text-left text-xs font-semibold text-ink transition hover:border-olive/50 hover:bg-white"
              >
                <span>Relatório de Convidados &amp; Mesas</span>
                <Printer className="h-4 w-4 text-olive" />
              </button>

              <button
                type="button"
                onClick={() => handlePrintReport('cronograma')}
                className="flex w-full items-center justify-between rounded-2xl border border-hairline bg-paper/65 px-4 py-3 text-left text-xs font-semibold text-ink transition hover:border-olive/50 hover:bg-white"
              >
                <span>Roteiro / Cronograma do Dia</span>
                <Printer className="h-4 w-4 text-olive" />
              </button>

              <button
                type="button"
                onClick={() => handlePrintReport('financeiro')}
                className="flex w-full items-center justify-between rounded-2xl border border-hairline bg-paper/65 px-4 py-3 text-left text-xs font-semibold text-ink transition hover:border-olive/50 hover:bg-white"
              >
                <span>Relatório Financeiro</span>
                <Printer className="h-4 w-4 text-olive" />
              </button>
            </div>
          </div>
        </div>

        {/* Configurações Gerais + Ranking */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <form
            onSubmit={handleSubmit}
            className="space-y-5 rounded-3xl border border-hairline bg-card p-6 shadow-editorial lg:col-span-2"
          >
            <div>
              <p className="micro-label">PERSONALIZAÇÃO DO CASAMENTO</p>
              <h2 className="font-editorial mt-1 text-2xl font-medium italic text-ink">
                Dados, Wi-Fi &amp; Preferências
              </h2>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="micro-label block">Nomes dos Noivos</label>
                  <input
                    type="text"
                    value={nomesNoivos}
                    onChange={(e) => setNomesNoivos(e.target.value)}
                    placeholder="Ex.: Vitória & Luis"
                    className="mt-1.5 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="micro-label block">Data do Casamento</label>
                  <input
                    type="text"
                    value={dataCasamento}
                    onChange={(e) => setDataCasamento(e.target.value)}
                    placeholder="Ex.: 14 de Novembro de 2028"
                    className="mt-1.5 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="micro-label flex items-center gap-1.5">
                    <Wifi className="h-3.5 w-3.5 text-olive" />
                    Rede Wi-Fi da Festa
                  </label>
                  <input
                    type="text"
                    value={wifiNome}
                    onChange={(e) => setWifiNome(e.target.value)}
                    placeholder="Ex.: Casamento_Vitoria_Luis"
                    className="mt-1.5 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="micro-label block">Senha do Wi-Fi</label>
                  <input
                    type="text"
                    value={wifiSenha}
                    onChange={(e) => setWifiSenha(e.target.value)}
                    placeholder="Ex.: amor2028"
                    className="mt-1.5 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-hairline bg-paper/55 px-4 py-3">
                  <div>
                    <p className="micro-label">LINK EXCLUSIVO DO EVENTO</p>
                    <p className="mt-0.5 font-mono text-xs font-semibold text-ink">
                      /e/{evento.slug}
                    </p>
                  </div>
                  {onOpenEventSettings && (
                    <button
                      type="button"
                      onClick={onOpenEventSettings}
                      className="inline-flex items-center gap-2 rounded-xl border border-olive/35 bg-olive-soft px-3.5 py-2 text-xs font-semibold text-olive transition hover:bg-olive hover:text-white"
                    >
                      <Settings2 className="h-3.5 w-3.5" />
                      Editar Módulos, PINs &amp; Validade
                    </button>
                  )}
                </div>

                {/* Paleta / Tema do Evento */}
                <div className="sm:col-span-2">
                  <p className="micro-label mb-2">TEMA / PALETA DO EVENTO</p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {EVENT_THEME_LIST.map((preset) => {
                      const active = temaCor === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setTemaCor(preset.id)}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                            active
                              ? 'border-olive bg-olive-soft/45 font-semibold text-ink'
                              : 'border-hairline bg-paper/50 text-warmgray hover:bg-white'
                          }`}
                        >
                          <span className="truncate">{preset.label}</span>
                          <span className="flex shrink-0 items-center gap-1">
                            <span
                              style={{ backgroundColor: preset.primary }}
                              className="h-3 w-3 rounded-full"
                            />
                            <span
                              style={{ backgroundColor: preset.badge }}
                              className="h-3 w-3 rounded-full border border-black/10"
                            />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="mt-4 space-y-2.5">
                <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-hairline bg-paper/50 p-3.5">
                  <div>
                    <p className="text-sm font-medium text-ink">
                      Permitir acesso ao Álbum Coletivo pelos convidados
                    </p>
                    <p className="text-xs text-warmgray">
                      Quando ativo, os convidados podem ver e baixar as fotos em /album.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={permitirAlbum}
                    onChange={(e) => setPermitirAlbum(e.target.checked)}
                    className="h-5 w-5 accent-olive"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-hairline bg-paper/50 p-3.5">
                  <div>
                    <p className="text-sm font-medium text-ink">
                      Permitir envio de vídeos curtos
                    </p>
                    <p className="text-xs text-warmgray">
                      Habilita câmera/galeria de vídeo na tela de captura dos convidados.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={permitirVideos}
                    onChange={(e) => setPermitirVideos(e.target.checked)}
                    className="h-5 w-5 accent-olive"
                  />
                </label>
              </div>
            </div>

            {feedback && (
              <div
                className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-medium ${
                  feedback.type === 'ok'
                    ? 'bg-olive-soft text-olive'
                    : 'bg-red-50 text-red-700'
                }`}
              >
                {feedback.type === 'ok' && <Check className="h-4 w-4" />}
                {feedback.msg}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-2xl bg-olive px-5 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-olive-hover disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Salvar Configurações
              </button>
            </div>
          </form>

          <div className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial">
            <div className="flex items-center justify-between">
              <p className="micro-label">RANKING AO VIVO</p>
              <Award className="h-4 w-4 text-olive" />
            </div>
            <h3 className="font-editorial mt-1 text-2xl font-medium italic text-ink">
              Líderes da Festa
            </h3>

            {ranking.length === 0 ? (
              <p className="mt-6 text-sm text-warmgray">
                Nenhum agente pontuou ainda.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-hairline">
                {ranking.slice(0, 6).map((agent, idx) => (
                  <li
                    key={String(agent.cartao_id)}
                    className="flex items-center justify-between py-2.5 text-sm"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="text-xs font-semibold tabular-nums text-olive">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-ink">
                          {agent.nome_convidado}
                        </p>
                        <p className="text-[11px] text-warmgray">
                          {agent.total_cenas} cenas
                          {agent.pontos_quiz > 0 ? ` · +${agent.pontos_quiz} quiz` : ''}
                        </p>
                      </div>
                    </div>
                    <span className="ml-2 rounded-full bg-paper px-2.5 py-0.5 text-xs font-semibold text-olive">
                      {agent.pontos_totais} pts
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Relatórios PDF (@media print) */}
      {activeReport && (
        <div className="print-only-container bg-white p-8 text-[#2D2628]">
          <div className="mx-auto max-w-[185mm]">
            <div className="border-b border-[#D8C3CA] pb-4 text-center">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#7A6B70]">
                {config.nome_assessoria || 'ASSESSORIA & CERIMONIAL'} · {config.nomes_noivos}
              </p>
              <h1 className="font-editorial mt-1 text-2xl font-semibold">
                {activeReport === 'convidados'
                  ? 'Relatório de Convidados & Mesas'
                  : activeReport === 'cronograma'
                    ? 'Roteiro & Cronograma do Dia'
                    : 'Relatório Financeiro do Evento'}
              </h1>
            </div>

            {activeReport === 'convidados' && (
              <div className="mt-5">
                <p className="mb-3 text-xs text-[#7A6B70]">
                  Total: {convidados.length} · Confirmados: {rsvpStats.confirmados} ·
                  Presentes: {rsvpStats.presentes}
                </p>
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#D8C3CA] text-[10px] uppercase">
                      <th className="py-2">Nome</th>
                      <th className="py-2">Família</th>
                      <th className="py-2">RSVP</th>
                      <th className="py-2">Mesa</th>
                      <th className="py-2">Restrições</th>
                    </tr>
                  </thead>
                  <tbody>
                    {convidados.map((g) => (
                      <tr key={g.id} className="border-b border-[#F0E4E8]">
                        <td className="py-1.5 font-medium">{g.nome}</td>
                        <td className="py-1.5">{g.familia || '-'}</td>
                        <td className="py-1.5">{g.status_rsvp}</td>
                        <td className="py-1.5">
                          {g.mesa_id ? mesaMap.get(g.mesa_id)?.nome || '-' : '-'}
                        </td>
                        <td className="py-1.5">{g.restricoes_alimentares || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {activeReport === 'cronograma' && (
              <div className="mt-5 space-y-3">
                {cronograma.map((item) => (
                  <div
                    key={item.id}
                    className="flex gap-4 border-b border-[#F0E4E8] pb-2.5 text-xs"
                  >
                    <span className="w-16 shrink-0 font-bold text-[#B86B77]">
                      {item.horario}
                    </span>
                    <div>
                      <p className="font-semibold">{item.titulo}</p>
                      {item.descricao && (
                        <p className="text-[#7A6B70]">{item.descricao}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeReport === 'financeiro' && (
              <div className="mt-5 space-y-5 text-xs">
                <div className="grid grid-cols-3 gap-3 rounded-lg border border-[#F0E4E8] p-3">
                  <div>
                    <p className="text-[10px] uppercase text-[#7A6B70]">Orçamento</p>
                    <p className="text-base font-bold">
                      {formatCurrencyBRL(finStats.orcamento)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-[#7A6B70]">Contratado</p>
                    <p className="text-base font-bold">
                      {formatCurrencyBRL(finStats.contratado)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-[#7A6B70]">Pago</p>
                    <p className="text-base font-bold text-[#B86B77]">
                      {formatCurrencyBRL(finStats.pago)}
                    </p>
                  </div>
                </div>

                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#D8C3CA] text-[10px] uppercase">
                      <th className="py-2">Fornecedor</th>
                      <th className="py-2">Categoria</th>
                      <th className="py-2">Valor</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {fornecedores.map((f) => (
                      <tr key={f.id} className="border-b border-[#F0E4E8]">
                        <td className="py-1.5 font-medium">{f.nome}</td>
                        <td className="py-1.5">{f.categoria}</td>
                        <td className="py-1.5">{formatCurrencyBRL(f.valor_contrato)}</td>
                        <td className="py-1.5">{f.status_pagamento}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
