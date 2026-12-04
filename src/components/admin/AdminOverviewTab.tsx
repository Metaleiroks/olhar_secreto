import { useState, type FormEvent } from 'react';
import {
  Award,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  Save,
  ShieldCheck,
  UserCheck,
  Users,
  Wifi,
} from 'lucide-react';
import type {
  AdminRole,
  Cartao,
  ConfiguracaoCasamento,
  Convidado,
  Envio,
  Missao,
  PermissionModuleKey,
  PermissoesEquipe,
  RankingAgente,
} from '../../types/database';
import { supabase } from '../../lib/supabase';

interface AdminOverviewTabProps {
  role: AdminRole;
  config: ConfiguracaoCasamento;
  cartoes: Cartao[];
  missoes: Missao[];
  envios: Envio[];
  convidados: Convidado[];
  ranking: RankingAgente[];
  onConfigSaved: (updated: ConfiguracaoCasamento) => void;
}

const PERMISSION_MODULES: { key: PermissionModuleKey; label: string }[] = [
  { key: 'visao_geral', label: 'Visão Geral' },
  { key: 'convidados', label: 'Convidados & Mesas' },
  { key: 'missoes', label: 'Banco de Missões' },
  { key: 'cartoes', label: 'Cartões & Impressão' },
  { key: 'cardapio', label: 'Cardápio' },
  { key: 'guia', label: 'Guia & Horários' },
  { key: 'fun', label: 'Gravata Pix & DJ' },
  { key: 'quiz', label: 'Quiz do Casal' },
  { key: 'moderacao', label: 'Moderação do Álbum' },
  { key: 'recepcao', label: 'Painel Recepção' },
  { key: 'dj', label: 'Painel DJ' },
];

export function AdminOverviewTab({
  role,
  config,
  cartoes,
  missoes,
  envios,
  convidados,
  ranking,
  onConfigSaved,
}: AdminOverviewTabProps) {
  const [nomesNoivos, setNomesNoivos] = useState(config.nomes_noivos);
  const [dataCasamento, setDataCasamento] = useState(config.data_casamento);
  const [pinAdmin, setPinAdmin] = useState(config.pin_admin);
  const [pinCerimonialista, setPinCerimonialista] = useState(
    config.pin_cerimonialista || ''
  );
  const [pinRecepcao, setPinRecepcao] = useState(config.pin_recepcao || '');
  const [pinDj, setPinDj] = useState(config.pin_dj || '');
  const [permissoes, setPermissoes] = useState<PermissoesEquipe>({
    cerimonialista: config.permissoes_equipe?.cerimonialista ?? [
      'convidados',
      'cartoes',
      'moderacao',
      'recepcao',
    ],
    recepcao: config.permissoes_equipe?.recepcao ?? ['recepcao'],
    dj: config.permissoes_equipe?.dj ?? ['dj'],
  });

  const [wifiNome, setWifiNome] = useState(config.wifi_nome || '');
  const [wifiSenha, setWifiSenha] = useState(config.wifi_senha || '');

  const [permitirAlbum, setPermitirAlbum] = useState(config.permitir_album_convidados);
  const [permitirVideos, setPermitirVideos] = useState(config.permitir_videos);

  const [saving, setSaving] = useState(false);
  const [copiedLink, setCopiedLink] = useState<string | null>(null);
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

  const expectedGuests = convidados.filter((g) => g.status_rsvp !== 'Recusado');
  const presentCount = expectedGuests.filter(
    (g) => g.chegou || g.status_presenca === 'Presente'
  ).length;
  const presencePct =
    expectedGuests.length > 0
      ? Math.round((presentCount / expectedGuests.length) * 100)
      : 0;

  function togglePermission(
    targetRole: keyof PermissoesEquipe,
    moduleKey: PermissionModuleKey
  ) {
    setPermissoes((prev) => {
      const current = prev[targetRole] ?? [];
      const next = current.includes(moduleKey)
        ? current.filter((k) => k !== moduleKey)
        : [...current, moduleKey];
      return { ...prev, [targetRole]: next };
    });
  }

  async function handleCopyRouteLink(path: string) {
    const url = `${window.location.origin}${path}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(path);
      window.setTimeout(() => setCopiedLink(null), 2500);
    } catch {
      // noop
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);

    const cleanNames = nomesNoivos.trim();
    const cleanPin = pinAdmin.trim();

    if (!cleanNames) {
      setFeedback({ type: 'err', msg: 'Informe os nomes dos noivos.' });
      return;
    }
    if (role === 'noivos' && cleanPin.length < 4) {
      setFeedback({ type: 'err', msg: 'O PIN dos Noivos deve ter pelo menos 4 caracteres.' });
      return;
    }

    setSaving(true);
    try {
      const payload =
        role === 'noivos'
          ? {
              nomes_noivos: cleanNames,
              data_casamento: dataCasamento.trim(),
              pin_admin: cleanPin,
              pin_cerimonialista: pinCerimonialista.trim() || null,
              pin_recepcao: pinRecepcao.trim() || null,
              pin_dj: pinDj.trim() || null,
              permissoes_equipe: permissoes,
              wifi_nome: wifiNome.trim(),
              wifi_senha: wifiSenha.trim(),
              permitir_album_convidados: permitirAlbum,
              permitir_videos: permitirVideos,
            }
          : {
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

      if (data) {
        onConfigSaved(data as ConfiguracaoCasamento);
      } else {
        const { data: inserted, error: insertErr } = await supabase
          .from('configuracoes_casamento')
          .insert({ id: config.id || 1, ...payload })
          .select()
          .single();
        if (insertErr) throw new Error(insertErr.message);
        onConfigSaved(inserted as ConfiguracaoCasamento);
      }
      setFeedback({ type: 'ok', msg: 'Configurações salvas com sucesso!' });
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
    <div className="space-y-6">
      {/* Métricas Ao Vivo (incluindo Presença) */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-olive/35 bg-olive-soft/60 p-5 shadow-editorial">
          <div className="flex items-center justify-between">
            <span className="micro-label text-olive">PRESENÇA AO VIVO</span>
            <UserCheck className="h-4 w-4 text-olive" />
          </div>
          <p className="font-editorial mt-2 text-3xl font-medium text-ink">
            {presentCount} <span className="text-xl text-warmgray">/ {expectedGuests.length}</span>
          </p>
          <p className="mt-1 text-xs font-medium text-olive">
            {presentCount} de {expectedGuests.length} convidados presentes ({presencePct}%)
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
            lembranças recebidas no álbum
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
            convidados que já enviaram cenas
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
            {missoes.filter((m) => m.ativa).length} missões ativas no banco
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Formulário de configurações + Wi-Fi + Equipe */}
        <form
          onSubmit={handleSubmit}
          className="space-y-6 rounded-3xl border border-hairline bg-card p-6 shadow-editorial lg:col-span-2"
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
                  Nome da Rede Wi-Fi da Festa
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

          {/* Seção Equipe & Permissões (Exclusiva para PIN dos Noivos) */}
          {role === 'noivos' && (
            <div className="border-t border-hairline pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="micro-label text-olive">EQUIPE &amp; PERMISSÕES</p>
                  <h3 className="font-editorial mt-0.5 text-2xl font-medium italic text-ink">
                    PINs de Acesso &amp; Painéis Dedicados
                  </h3>
                </div>
                <ShieldCheck className="h-5 w-5 text-olive" />
              </div>

              {/* PINs */}
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="micro-label block">PIN Noivos (Total)</label>
                  <input
                    type="text"
                    maxLength={12}
                    value={pinAdmin}
                    onChange={(e) => setPinAdmin(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-sm font-semibold tracking-widest text-ink focus:border-olive focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="micro-label block">PIN Cerimonialista</label>
                  <input
                    type="text"
                    maxLength={12}
                    value={pinCerimonialista}
                    onChange={(e) => setPinCerimonialista(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-sm font-semibold tracking-widest text-ink focus:border-olive focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="micro-label block">PIN Recepção</label>
                  <input
                    type="text"
                    maxLength={12}
                    value={pinRecepcao}
                    onChange={(e) => setPinRecepcao(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-sm font-semibold tracking-widest text-ink focus:border-olive focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="micro-label block">PIN DJ</label>
                  <input
                    type="text"
                    maxLength={12}
                    value={pinDj}
                    onChange={(e) => setPinDj(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-sm font-semibold tracking-widest text-ink focus:border-olive focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Links diretos copiáveis */}
              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {[
                  { path: '/recepcao', label: 'Painel Recepção (/recepcao)' },
                  { path: '/dj', label: 'Painel DJ (/dj)' },
                  { path: '/mesas', label: 'Mesas & Check-in (/mesas)' },
                  { path: '/resumo', label: 'Resumo Wrapped (/resumo)' },
                ].map((lnk) => (
                  <div
                    key={lnk.path}
                    className="flex items-center justify-between gap-2 rounded-xl border border-hairline bg-paper/55 px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-ink">{lnk.label}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCopyRouteLink(lnk.path)}
                        className="inline-flex items-center gap-1 rounded-lg border border-hairline bg-white px-2 py-1 text-[11px] font-medium text-ink hover:border-olive/50"
                      >
                        {copiedLink === lnk.path ? (
                          <>
                            <Check className="h-3 w-3 text-olive" />
                            Copiado!
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3 text-olive" />
                            Copiar
                          </>
                        )}
                      </button>
                      <a
                        href={lnk.path}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg bg-olive-soft p-1 text-olive hover:bg-olive hover:text-white"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>

              {/* Checkboxes de Permissões por Função */}
              <div className="mt-5 space-y-3">
                <p className="micro-label">MÓDULOS LIBERADOS POR FUNÇÃO</p>
                {(
                  [
                    { key: 'cerimonialista', title: 'Cerimonialista' },
                    { key: 'recepcao', title: 'Recepção' },
                    { key: 'dj', title: 'DJ' },
                  ] as const
                ).map((group) => {
                  const selected = permissoes[group.key] ?? [];
                  return (
                    <div
                      key={group.key}
                      className="rounded-2xl border border-hairline bg-paper/45 p-3.5"
                    >
                      <p className="text-xs font-semibold text-ink">
                        {group.title}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {PERMISSION_MODULES.map((mod) => {
                          const checked = selected.includes(mod.key);
                          return (
                            <label
                              key={mod.key}
                              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition ${
                                checked
                                  ? 'border-olive bg-olive-soft font-semibold text-olive'
                                  : 'border-hairline bg-white text-warmgray'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => togglePermission(group.key, mod.key)}
                                className="h-3 w-3 accent-olive"
                              />
                              {mod.label}
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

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

        {/* Mini ranking ao vivo */}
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
              Nenhum agente pontuou ainda. Quando os convidados escanearem os cartões, o pódio aparecerá aqui.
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
  );
}
