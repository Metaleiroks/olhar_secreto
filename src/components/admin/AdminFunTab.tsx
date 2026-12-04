import { useState, type FormEvent } from 'react';
import { saveAs } from 'file-saver';
import {
  Ban,
  Check,
  Copy,
  Download,
  Gift,
  Loader2,
  Music,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AdminRole,
  ConfiguracaoCasamento,
  ContribuicaoGravata,
  CotaGravata,
  PedidoMusica,
} from '../../types/database';
import { buildEventUrl } from '../../lib/eventoScope';
import { formatCurrencyBRL, supabase } from '../../lib/supabase';

interface AdminFunTabProps {
  role: AdminRole;
  eventoId: string;
  eventoSlug?: string;
  config: ConfiguracaoCasamento;
  cotas: CotaGravata[];
  contribuicoes: ContribuicaoGravata[];
  pedidosMusica: PedidoMusica[];
  onConfigSaved: (updated: ConfiguracaoCasamento) => void;
  onRefresh: () => Promise<void>;
}

const PRESET_COTAS = [
  { titulo: 'Dose de Whisky pro Noivo', descricao: 'Para dar coragem na pista!', valor: 50, icone: '🥃' },
  { titulo: 'Ajuda pro Buquê da Noiva', descricao: 'Para o buquê voar ainda mais longe.', valor: 100, icone: '💐' },
  { titulo: 'Jantar Romântico na Lua de Mel', descricao: 'Um brinde especial na viagem.', valor: 150, icone: '🍷' },
  { titulo: 'Open Bar dos Padrinhos', descricao: 'Mantendo a energia lá em cima.', valor: 80, icone: '🥂' },
  { titulo: 'Café da Manhã no Hotel', descricao: 'Mimo pós-festa para os recém-casados.', valor: 120, icone: '🥐' },
  { titulo: 'Passeio Inesquecível na Viagem', descricao: 'Aventura garantida na lua de mel.', valor: 250, icone: '✈️' },
];

export function AdminFunTab({
  role,
  eventoId,
  eventoSlug,
  config,
  cotas,
  contribuicoes,
  pedidosMusica,
  onConfigSaved,
  onRefresh,
}: AdminFunTabProps) {
  const [chavePix, setChavePix] = useState(config.chave_pix || '');
  const [nomeTitular, setNomeTitular] = useState(
    config.nome_titular_pix || config.nomes_noivos
  );
  const [metaGravata, setMetaGravata] = useState(Number(config.meta_gravata) || 5000);

  const [cotaTitulo, setCotaTitulo] = useState('');
  const [cotaDesc, setCotaDesc] = useState('');
  const [cotaValor, setCotaValor] = useState(100);
  const [cotaIcone, setCotaIcone] = useState('🥂');

  const [busy, setBusy] = useState(false);
  const [copiedDjLink, setCopiedDjLink] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  async function handleCopyDjUrl() {
    const url = `${window.location.origin}${buildEventUrl(eventoSlug, '/dj')}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedDjLink(true);
      window.setTimeout(() => setCopiedDjLink(false), 2200);
    } catch {
      // noop
    }
  }

  const totalArrecadado = contribuicoes.reduce(
    (sum, item) => sum + (Number(item.valor) || 0),
    0
  );

  async function handleSavePixConfig(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatusMsg('');
    try {
      const payload = {
        chave_pix: chavePix.trim(),
        nome_titular_pix: nomeTitular.trim(),
        meta_gravata: Number(metaGravata) || 0,
      };
      const { data, error } = await supabase
        .from('configuracoes_casamento')
        .update(payload)
        .eq('id', config.id || 1)
        .select()
        .single();
      if (error) throw new Error(error.message);
      onConfigSaved(data as ConfiguracaoCasamento);
      setStatusMsg('Configurações da Operação Gravata Pix salvas!');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Erro ao salvar Pix.');
    } finally {
      setBusy(false);
    }
  }

  async function handleLoadPresetCotas() {
    setBusy(true);
    setStatusMsg('');
    try {
      const existing = new Set(cotas.map((c) => c.titulo.trim().toLowerCase()));
      const toInsert = PRESET_COTAS.filter(
        (p) => !existing.has(p.titulo.toLowerCase())
      ).map((p) => ({ ...p, ativa: true, evento_id: eventoId }));

      if (toInsert.length === 0) {
        setStatusMsg('As cotas divertidas já estão cadastradas!');
        return;
      }
      const { error } = await supabase.from('cotas_gravata').insert(toInsert);
      if (error) throw new Error(error.message);
      await onRefresh();
      setStatusMsg(`${toInsert.length} cotas divertidas adicionadas!`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Erro ao carregar cotas.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateCota(e: FormEvent) {
    e.preventDefault();
    if (!cotaTitulo.trim()) return;
    setBusy(true);
    try {
      const { error } = await supabase.from('cotas_gravata').insert({
        titulo: cotaTitulo.trim(),
        descricao: cotaDesc.trim(),
        valor: Number(cotaValor) || 50,
        icone: cotaIcone.trim() || '🥂',
        ativa: true,
        evento_id: eventoId,
      });
      if (error) throw new Error(error.message);
      setCotaTitulo('');
      setCotaDesc('');
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleCota(cota: CotaGravata) {
    setBusy(true);
    try {
      await supabase
        .from('cotas_gravata')
        .update({ ativa: !cota.ativa })
        .eq('id', cota.id);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteCota(cota: CotaGravata) {
    if (!window.confirm(`Excluir a cota "${cota.titulo}"?`)) return;
    setBusy(true);
    try {
      await supabase
        .from('contribuicoes_gravata')
        .update({ cota_id: null })
        .eq('cota_id', cota.id);
      await supabase.from('cotas_gravata').delete().eq('id', cota.id);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteContribuicao(id: string) {
    if (!window.confirm('Remover este registro de contribuição?')) return;
    setBusy(true);
    try {
      await supabase.from('contribuicoes_gravata').delete().eq('id', id);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleBlockSong(song: PedidoMusica) {
    setBusy(true);
    try {
      const nextStatus = song.status === 'bloqueada' ? 'aprovada' : 'bloqueada';
      await supabase
        .from('pedidos_musica')
        .update({ status: nextStatus })
        .eq('id', song.id);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteSong(song: PedidoMusica) {
    if (!window.confirm(`Excluir pedido "${song.titulo_musica}"?`)) return;
    setBusy(true);
    try {
      await supabase.from('pedidos_musica').delete().eq('id', song.id);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  function handleExportDjList(format: 'txt' | 'csv') {
    const approved = [...pedidosMusica]
      .filter((s) => s.status !== 'bloqueada')
      .sort((a, b) => (b.votos || 0) - (a.votos || 0));

    if (format === 'txt') {
      const lines = [
        `LISTA DE PEDIDOS PARA O DJ — ${config.nomes_noivos}`,
        `Total: ${approved.length} músicas (ordenadas por votos)`,
        '==================================================',
        '',
        ...approved.map(
          (s, idx) =>
            `${String(idx + 1).padStart(2, '0')}. ${s.titulo_musica} — ${s.artista} (${s.votos} votos | pedido por ${s.nome_convidado})`
        ),
      ];
      const blob = new Blob([lines.join('\n')], {
        type: 'text/plain;charset=utf-8',
      });
      saveAs(blob, 'lista-musicas-dj.txt');
    } else {
      const escapeCsv = (val: string) => `"${(val || '').replace(/"/g, '""')}"`;
      const rows = [
        'Posicao,Musica,Artista,Votos,Convidado',
        ...approved.map((s, idx) =>
          [
            idx + 1,
            escapeCsv(s.titulo_musica),
            escapeCsv(s.artista),
            s.votos || 0,
            escapeCsv(s.nome_convidado),
          ].join(',')
        ),
      ];
      const blob = new Blob(['\uFEFF' + rows.join('\n')], {
        type: 'text/csv;charset=utf-8',
      });
      saveAs(blob, 'lista-musicas-dj.csv');
    }
  }

  const sortedSongs = [...pedidosMusica].sort(
    (a, b) => (b.votos || 0) - (a.votos || 0)
  );

  return (
    <div className="space-y-6">
      {statusMsg && (
        <div className="flex items-center justify-between rounded-2xl border border-olive/30 bg-olive-soft px-4 py-3 text-xs font-medium text-olive">
          <span>{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg('')}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Seção 1: Operação Gravata Pix */}
      <div className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="micro-label">OPERAÇÃO GRAVATA PIX (/gravata)</p>
            <h2 className="font-editorial mt-1 text-2xl font-medium italic text-ink">
              Chave Pix, Meta &amp; Cotas
            </h2>
            <p className="mt-1 text-xs text-warmgray">
              Arrecadado até agora:{' '}
              <strong className="text-olive">
                {formatCurrencyBRL(totalArrecadado)}
              </strong>{' '}
              ({contribuicoes.length} registros)
            </p>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleLoadPresetCotas}
            className="inline-flex shrink-0 items-center gap-2 rounded-2xl border border-olive/35 bg-olive-soft px-4 py-2.5 text-xs font-semibold text-olive transition hover:bg-olive hover:text-white"
          >
            <Sparkles className="h-4 w-4" />
            Carregar cotas divertidas prontas
          </button>
        </div>

        {/* Config Pix — edição da chave Pix restrita ao PIN dos Noivos */}
        {role === 'noivos' ? (
          <form
            onSubmit={handleSavePixConfig}
            className="mt-5 grid grid-cols-1 gap-3 border-t border-hairline pt-5 sm:grid-cols-4"
          >
            <div className="sm:col-span-2">
              <label className="micro-label block">Chave Pix</label>
              <input
                type="text"
                value={chavePix}
                onChange={(e) => setChavePix(e.target.value)}
                placeholder="CPF, E-mail, Celular ou Chave Aleatória"
                className="mt-1 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="micro-label block">Nome do Titular Pix</label>
              <input
                type="text"
                value={nomeTitular}
                onChange={(e) => setNomeTitular(e.target.value)}
                placeholder="Vitória & Luis"
                className="mt-1 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="micro-label block">Meta (R$)</label>
              <div className="mt-1 flex gap-2">
                <input
                  type="number"
                  min={0}
                  value={metaGravata}
                  onChange={(e) => setMetaGravata(Number(e.target.value))}
                  className="w-full rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={busy}
                  title="Salvar Pix"
                  className="inline-flex shrink-0 items-center justify-center rounded-xl bg-olive px-3.5 text-white hover:bg-olive-hover"
                >
                  <Save className="h-4 w-4" />
                </button>
              </div>
            </div>
          </form>
        ) : (
          <p className="mt-4 rounded-xl border border-hairline bg-paper/60 px-4 py-2.5 text-xs text-warmgray">
            A edição da Chave Pix é exclusiva do PIN dos Noivos. Você pode gerenciar
            as cotas abaixo normalmente.
          </p>
        )}

        {/* Adicionar cota */}
        <form
          onSubmit={handleCreateCota}
          className="mt-5 grid grid-cols-1 gap-2.5 border-t border-hairline pt-5 sm:grid-cols-12"
        >
          <input
            type="text"
            maxLength={4}
            value={cotaIcone}
            onChange={(e) => setCotaIcone(e.target.value)}
            placeholder="🥂"
            className="rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-center text-sm sm:col-span-1"
          />
          <input
            type="text"
            required
            value={cotaTitulo}
            onChange={(e) => setCotaTitulo(e.target.value)}
            placeholder="Título da cota (ex.: Ajuda pro Buquê)"
            className="rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-sm text-ink sm:col-span-4"
          />
          <input
            type="text"
            value={cotaDesc}
            onChange={(e) => setCotaDesc(e.target.value)}
            placeholder="Descrição divertida (opcional)"
            className="rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-sm text-ink sm:col-span-4"
          />
          <input
            type="number"
            min={1}
            value={cotaValor}
            onChange={(e) => setCotaValor(Number(e.target.value))}
            placeholder="R$"
            className="rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-sm text-ink sm:col-span-1"
          />
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center justify-center gap-1 rounded-xl bg-ink px-3 py-2 text-xs font-semibold uppercase text-white hover:bg-olive sm:col-span-2"
          >
            <Plus className="h-4 w-4" />
            Criar
          </button>
        </form>

        {/* Lista de Cotas */}
        {cotas.length > 0 && (
          <ul className="mt-4 divide-y divide-hairline">
            {cotas.map((cota) => (
              <li
                key={cota.id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div className="flex items-center gap-3">
                  <span className="text-xl">{cota.icone || '🥂'}</span>
                  <div>
                    <p
                      className={`text-sm font-medium ${
                        cota.ativa ? 'text-ink' : 'text-warmgray line-through'
                      }`}
                    >
                      {cota.titulo} —{' '}
                      <span className="font-semibold text-olive">
                        {formatCurrencyBRL(cota.valor)}
                      </span>
                    </p>
                    {cota.descricao && (
                      <p className="text-xs text-warmgray">{cota.descricao}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleCota(cota)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                      cota.ativa
                        ? 'bg-olive-soft text-olive'
                        : 'border border-hairline bg-paper text-warmgray'
                    }`}
                  >
                    {cota.ativa ? 'Ativa' : 'Oculta'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCota(cota)}
                    className="rounded-lg p-1.5 text-warmgray hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {/* Contribuições recentes */}
        {contribuicoes.length > 0 && (
          <div className="mt-5 border-t border-hairline pt-4">
            <p className="micro-label mb-2 flex items-center gap-1.5">
              <Gift className="h-3.5 w-3.5 text-olive" />
              CONTRIBUIÇÕES REGISTRADAS ({contribuicoes.length})
            </p>
            <ul className="max-h-56 divide-y divide-hairline/70 overflow-y-auto">
              {contribuicoes.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center justify-between gap-3 py-2 text-xs"
                >
                  <div>
                    <strong className="text-ink">{c.nome_convidado}</strong> ·{' '}
                    <span className="font-semibold text-olive">
                      {formatCurrencyBRL(c.valor)}
                    </span>
                    {c.recado ? (
                      <span className="ml-2 italic text-warmgray">
                        “{c.recado}”
                      </span>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteContribuicao(c.id)}
                    className="text-warmgray hover:text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Seção 2: Moderação de Pedidos de Música para o DJ */}
      <div className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="micro-label">
              PEDIDOS PARA O DJ ({eventoSlug ? `/e/${eventoSlug}/musica` : '/musica'})
            </p>
            <h2 className="font-editorial mt-1 flex items-center gap-2 text-2xl font-medium italic text-ink">
              <Music className="h-5 w-5 text-olive" />
              Fila de Músicas ({sortedSongs.length})
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopyDjUrl}
              className="inline-flex items-center gap-1.5 rounded-xl border border-olive/35 bg-olive-soft px-3.5 py-2 text-xs font-semibold text-olive transition hover:bg-olive hover:text-white"
            >
              {copiedDjLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedDjLink ? 'Link do DJ Copiado!' : 'Copiar Link do Painel DJ'}
            </button>
            <button
              type="button"
              disabled={sortedSongs.length === 0}
              onClick={() => handleExportDjList('txt')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-hairline bg-paper/70 px-3.5 py-2 text-xs font-semibold text-ink transition hover:border-olive/50 disabled:opacity-50"
            >
              <Download className="h-4 w-4 text-olive" />
              Exportar DJ (.txt)
            </button>
            <button
              type="button"
              disabled={sortedSongs.length === 0}
              onClick={() => handleExportDjList('csv')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-olive px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-olive-hover disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              Exportar DJ (.csv)
            </button>
          </div>
        </div>

        {sortedSongs.length === 0 ? (
          <p className="py-8 text-center text-sm text-warmgray">
            Nenhum pedido de música enviado ainda.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-hairline">
            {sortedSongs.map((song) => {
              const blocked = song.status === 'bloqueada';
              return (
                <li
                  key={song.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div>
                    <p
                      className={`text-sm font-semibold ${
                        blocked ? 'text-warmgray line-through' : 'text-ink'
                      }`}
                    >
                      {song.titulo_musica} — {song.artista}
                    </p>
                    <p className="text-xs text-warmgray">
                      <strong className="text-olive">{song.votos || 0} votos</strong> ·
                      pedido por {song.nome_convidado}
                      {blocked && ' · (Bloqueada)'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggleBlockSong(song)}
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold ${
                        blocked
                          ? 'bg-olive-soft text-olive'
                          : 'border border-amber-200 bg-amber-50 text-amber-800'
                      }`}
                    >
                      {blocked ? (
                        <>
                          <Check className="h-3 w-3" />
                          Liberar
                        </>
                      ) : (
                        <>
                          <Ban className="h-3 w-3" />
                          Bloquear
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDeleteSong(song)}
                      className="rounded-lg p-1.5 text-warmgray hover:bg-red-50 hover:text-red-700"
                    >
                      {busy ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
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
