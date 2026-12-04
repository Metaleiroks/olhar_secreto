import { useState, type FormEvent } from 'react';
import { Award, Camera, Check, CheckCircle2, Loader2, Save, Users } from 'lucide-react';
import type {
  AdminRole,
  Cartao,
  ConfiguracaoCasamento,
  Envio,
  Missao,
  RankingAgente,
} from '../../types/database';
import { supabase } from '../../lib/supabase';

interface AdminOverviewTabProps {
  role: AdminRole;
  config: ConfiguracaoCasamento;
  cartoes: Cartao[];
  missoes: Missao[];
  envios: Envio[];
  ranking: RankingAgente[];
  onConfigSaved: (updated: ConfiguracaoCasamento) => void;
}

export function AdminOverviewTab({
  role,
  config,
  cartoes,
  missoes,
  envios,
  ranking,
  onConfigSaved,
}: AdminOverviewTabProps) {
  const [nomesNoivos, setNomesNoivos] = useState(config.nomes_noivos);
  const [dataCasamento, setDataCasamento] = useState(config.data_casamento);
  const [pinAdmin, setPinAdmin] = useState(config.pin_admin);
  const [pinCerimonialista, setPinCerimonialista] = useState(
    config.pin_cerimonialista || ''
  );
  const [permitirAlbum, setPermitirAlbum] = useState(config.permitir_album_convidados);
  const [permitirVideos, setPermitirVideos] = useState(config.permitir_videos);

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
      setFeedback({ type: 'err', msg: 'O PIN de acesso deve ter pelo menos 4 caracteres.' });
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
              permitir_album_convidados: permitirAlbum,
              permitir_videos: permitirVideos,
            }
          : {
              nomes_noivos: cleanNames,
              data_casamento: dataCasamento.trim(),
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
      {/* Métricas */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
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
        {/* Formulário de configurações */}
        <form
          onSubmit={handleSubmit}
          className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial lg:col-span-2"
        >
          <p className="micro-label">PERSONALIZAÇÃO DO CASAMENTO</p>
          <h2 className="font-editorial mt-1 text-2xl font-medium italic text-ink">
            Dados & Preferências
          </h2>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                placeholder="Ex.: 14 de Novembro de 2026"
                className="mt-1.5 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
              />
            </div>

            {role === 'noivos' && (
              <>
                <div>
                  <label className="micro-label block">PIN dos Noivos (Admin)</label>
                  <input
                    type="text"
                    maxLength={12}
                    value={pinAdmin}
                    onChange={(e) => setPinAdmin(e.target.value)}
                    placeholder="Ex.: 1234"
                    className="mt-1.5 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm tracking-widest text-ink focus:border-olive focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="micro-label block">
                    PIN da Cerimonialista (sem Backoffice)
                  </label>
                  <input
                    type="text"
                    maxLength={12}
                    value={pinCerimonialista}
                    onChange={(e) => setPinCerimonialista(e.target.value)}
                    placeholder="Ex.: 5678"
                    className="mt-1.5 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm tracking-widest text-ink focus:border-olive focus:bg-white focus:outline-none"
                  />
                </div>
              </>
            )}
          </div>

          <div className="mt-5 space-y-3 border-t border-hairline pt-5">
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

          {feedback && (
            <div
              className={`mt-4 flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-medium ${
                feedback.type === 'ok'
                  ? 'bg-olive-soft text-olive'
                  : 'bg-red-50 text-red-700'
              }`}
            >
              {feedback.type === 'ok' && <Check className="h-4 w-4" />}
              {feedback.msg}
            </div>
          )}

          <div className="mt-5 flex justify-end">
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
                        Agente Nº {agent.numero_agente}
                      </p>
                    </div>
                  </div>
                  <span className="ml-2 rounded-full bg-paper px-2.5 py-0.5 text-xs font-semibold text-ink">
                    {agent.total_cenas}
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
