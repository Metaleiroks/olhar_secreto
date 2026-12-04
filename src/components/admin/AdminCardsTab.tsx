import { useMemo, useState } from 'react';
import {
  Check,
  Download,
  ExternalLink,
  Eye,
  FileArchive,
  Loader2,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  CardDesignStyle,
  Cartao,
  CartaoMissao,
  ConfiguracaoCasamento,
  Envio,
  Missao,
} from '../../types/database';
import {
  CARD_DESIGN_STYLES,
  distributeBalancedMissions,
  downloadAllCardsPngZip,
  downloadSingleCardPng,
  downloadTableDisplayPng,
  generateUniqueShortCode,
  type PrintableCardData,
} from '../../lib/cardGenerator';
import { MISSOES_PRONTAS_CASAMENTO } from '../../data/presetMissions';
import { supabase } from '../../lib/supabase';
import { PrintableWeddingCard } from '../PrintableWeddingCard';
import {
  PrintableTableDisplay,
  TABLE_DISPLAY_OPTIONS,
  type TableDisplayTarget,
} from '../PrintableTableDisplay';

type GeneratorMode = 'lista' | 'avulsos';
type CardProgressStatus = 'concluido' | 'em_andamento' | 'nao_acessou';
type StatusFilter = 'todos' | CardProgressStatus;

interface EnrichedCardData extends PrintableCardData {
  status: CardProgressStatus;
  mainCaptured: number;
  extrasCount: number;
  totalSent: number;
}

interface AdminCardsTabProps {
  config: ConfiguracaoCasamento;
  cartoes: Cartao[];
  cartaoMissoes: CartaoMissao[];
  missoes: Missao[];
  envios: Envio[];
  designStyle: CardDesignStyle;
  onChangeDesignStyle: (style: CardDesignStyle) => void;
  onRefresh: () => Promise<void>;
}

const MISSIONS_PER_CARD_OPTIONS = [3, 4, 5, 6] as const;

export function AdminCardsTab({
  config,
  cartoes,
  cartaoMissoes,
  missoes,
  envios,
  designStyle,
  onChangeDesignStyle,
  onRefresh,
}: AdminCardsTabProps) {
  const [generatorMode, setGeneratorMode] = useState<GeneratorMode>('lista');
  const [guestListText, setGuestListText] = useState('');
  const [batchQuantity, setBatchQuantity] = useState(15);
  const [missionsPerCard, setMissionsPerCard] = useState<number>(5);

  const [generating, setGenerating] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('todos');
  const [printScope, setPrintScope] = useState<'todos' | 'filtrados'>('todos');
  const [showPrintPreview, setShowPrintPreview] = useState(false);

  const [printMode, setPrintMode] = useState<'cards' | 'displays'>('cards');
  const [displayRoute, setDisplayRoute] = useState<TableDisplayTarget>('/cardapio');
  const [displayCopies, setDisplayCopies] = useState(2);
  const [showDisplayPreview, setShowDisplayPreview] = useState(false);
  const [displayPngBusy, setDisplayPngBusy] = useState(false);

  const [editingGuestCardId, setEditingGuestCardId] = useState<
    number | string | null
  >(null);
  const [guestNameInput, setGuestNameInput] = useState('');

  const [editingMissionsCard, setEditingMissionsCard] =
    useState<PrintableCardData | null>(null);
  const [selectedMissionIds, setSelectedMissionIds] = useState<string[]>([]);

  const [pngBusyId, setPngBusyId] = useState<string | null>(null);
  const [zipProgress, setZipProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [statusMsg, setStatusMsg] = useState('');

  // Nomes detectados na caixa de importação (1 por linha, ignorando linhas vazias)
  const parsedGuestNames = useMemo(() => {
    return guestListText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
  }, [guestListText]);

  const activeMissions = useMemo(
    () => missoes.filter((m) => m.ativa),
    [missoes]
  );

  const missionMap = useMemo(() => {
    const map = new Map<string, Missao>();
    for (const m of missoes) map.set(String(m.id), m);
    return map;
  }, [missoes]);

  // Agrupa envios por cartao_id para calcular status ao vivo de cada convidado
  const enviosByCardId = useMemo(() => {
    const map = new Map<string, Envio[]>();
    for (const envio of envios) {
      const k = String(envio.cartao_id);
      const list = map.get(k) ?? [];
      list.push(envio);
      map.set(k, list);
    }
    return map;
  }, [envios]);

  const enrichedCards: EnrichedCardData[] = useMemo(() => {
    const grouped = new Map<string, CartaoMissao[]>();
    for (const cm of cartaoMissoes) {
      const k = String(cm.cartao_id);
      const list = grouped.get(k) ?? [];
      list.push(cm);
      grouped.set(k, list);
    }

    return [...cartoes]
      .sort((a, b) => a.numero_agente - b.numero_agente)
      .map((cartao) => {
        const links = (grouped.get(String(cartao.id)) ?? []).sort(
          (a, b) => a.ordem - b.ordem
        );
        const cardMissions = links
          .map((l) => missionMap.get(String(l.missao_id)))
          .filter((m): m is Missao => Boolean(m));

        const cardEnvios = enviosByCardId.get(String(cartao.id)) ?? [];
        const assignedMissionIds = new Set(cardMissions.map((m) => String(m.id)));
        const capturedMainIds = new Set<string>();
        let extrasCount = 0;

        for (const e of cardEnvios) {
          if (e.missao_id !== null && e.missao_id !== undefined) {
            const mKey = String(e.missao_id);
            if (assignedMissionIds.size === 0 || assignedMissionIds.has(mKey)) {
              capturedMainIds.add(mKey);
            }
          } else {
            extrasCount += 1;
          }
        }

        const mainCaptured = capturedMainIds.size;
        const totalSent = cardEnvios.length;
        const expectedCount = cardMissions.length;

        let status: CardProgressStatus = 'nao_acessou';
        if (expectedCount > 0 && mainCaptured >= expectedCount) {
          status = 'concluido';
        } else if (totalSent > 0) {
          status = 'em_andamento';
        }

        return {
          cartao,
          missoes: cardMissions,
          status,
          mainCaptured,
          extrasCount,
          totalSent,
        };
      });
  }, [cartoes, cartaoMissoes, missionMap, enviosByCardId]);

  const statusCounts = useMemo(() => {
    let concluido = 0;
    let em_andamento = 0;
    let nao_acessou = 0;
    for (const item of enrichedCards) {
      if (item.status === 'concluido') concluido += 1;
      else if (item.status === 'em_andamento') em_andamento += 1;
      else nao_acessou += 1;
    }
    return {
      todos: enrichedCards.length,
      concluido,
      em_andamento,
      nao_acessou,
    };
  }, [enrichedCards]);

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedCards.filter((item) => {
      if (statusFilter !== 'todos' && item.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.cartao.codigo.toLowerCase().includes(q) ||
        String(item.cartao.numero_agente).includes(q) ||
        (item.cartao.nome_convidado || '').toLowerCase().includes(q)
      );
    });
  }, [enrichedCards, search, statusFilter]);

  const isFilterActive = Boolean(search.trim()) || statusFilter !== 'todos';

  const cardsForPrintAndExport = useMemo(() => {
    if (isFilterActive && printScope === 'filtrados') {
      return filteredCards;
    }
    return enrichedCards;
  }, [isFilterActive, printScope, filteredCards, enrichedCards]);

  // Agrupamento em páginas A4 de 4 cartões por folha
  const a4Pages = useMemo(() => {
    const pages: PrintableCardData[][] = [];
    for (let i = 0; i < cardsForPrintAndExport.length; i += 4) {
      pages.push(cardsForPrintAndExport.slice(i, i + 4));
    }
    return pages;
  }, [cardsForPrintAndExport]);

  async function ensurePresetMissionsIfNeeded(requiredCount: number): Promise<Missao[]> {
    if (activeMissions.length >= requiredCount) return activeMissions;

    const existingTitles = new Set(
      missoes.map((m) => m.titulo.trim().toLowerCase())
    );
    const toInsert = MISSOES_PRONTAS_CASAMENTO.filter(
      (p) => !existingTitles.has(p.titulo.trim().toLowerCase())
    ).map((p) => ({
      titulo: p.titulo,
      categoria: p.categoria,
      ativa: true,
    }));

    if (toInsert.length > 0) {
      const { error } = await supabase.from('missoes').insert(toInsert);
      if (error) throw new Error(error.message);
    }

    const { data, error: fetchErr } = await supabase
      .from('missoes')
      .select('*')
      .eq('ativa', true);
    if (fetchErr) throw new Error(fetchErr.message);
    return (data ?? []) as Missao[];
  }

  async function generateCardsWithGuestNames(guestNames: (string | null)[]) {
    if (guestNames.length === 0) return;

    setGenerating(true);
    setStatusMsg('');

    try {
      let pool = activeMissions;
      if (pool.length < missionsPerCard) {
        pool = await ensurePresetMissionsIfNeeded(missionsPerCard);
      }
      if (pool.length < missionsPerCard) {
        throw new Error(
          `São necessárias pelo menos ${missionsPerCard} missões ativas para gerar os cartões.`
        );
      }

      const existingCodes = new Set(cartoes.map((c) => c.codigo.toUpperCase()));
      const maxAgent = cartoes.reduce(
        (max, c) => (c.numero_agente > max ? c.numero_agente : max),
        0
      );

      const newCardsPayload = guestNames.map((guestName, idx) => ({
        codigo: generateUniqueShortCode(existingCodes),
        numero_agente: maxAgent + idx + 1,
        nome_convidado: guestName,
      }));

      // Insere os cartões em lotes de 100 para lidar com 130+ convidados com tranquilidade
      const insertedCards: Cartao[] = [];
      for (let i = 0; i < newCardsPayload.length; i += 100) {
        const chunk = newCardsPayload.slice(i, i + 100);
        const { data, error: insertCardsErr } = await supabase
          .from('cartoes')
          .insert(chunk)
          .select('*');

        if (insertCardsErr || !data) {
          throw new Error(insertCardsErr?.message || 'Erro ao criar cartões.');
        }
        insertedCards.push(...(data as Cartao[]));
      }

      const orderedInserted = [...insertedCards].sort(
        (a, b) => a.numero_agente - b.numero_agente
      );

      const distributed = distributeBalancedMissions(
        pool,
        orderedInserted.length,
        missionsPerCard
      );

      const linksPayload: {
        cartao_id: number | string;
        missao_id: number | string;
        ordem: number;
      }[] = [];

      orderedInserted.forEach((card, cardIdx) => {
        const chosen = distributed[cardIdx];
        chosen.forEach((missao, orderIdx) => {
          linksPayload.push({
            cartao_id: card.id,
            missao_id: missao.id,
            ordem: orderIdx + 1,
          });
        });
      });

      for (let i = 0; i < linksPayload.length; i += 500) {
        const chunk = linksPayload.slice(i, i + 500);
        const { error: linksErr } = await supabase
          .from('cartoes_missoes')
          .insert(chunk);

        if (linksErr) {
          throw new Error(`Erro ao vincular missões aos cartões: ${linksErr.message}`);
        }
      }

      await onRefresh();
      setStatusMsg(
        `${orderedInserted.length} ${
          orderedInserted.length === 1 ? 'cartão gerado' : 'cartões gerados'
        } (Agente Nº ${maxAgent + 1} até Nº ${
          maxAgent + orderedInserted.length
        }, com ${missionsPerCard} missões cada)!`
      );

      if (generatorMode === 'lista') {
        setGuestListText('');
      }
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : 'Erro ao gerar lote de cartões.'
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleGenerateFromGuestList() {
    if (parsedGuestNames.length === 0) {
      setStatusMsg('Cole ao menos 1 nome na lista de convidados.');
      return;
    }
    await generateCardsWithGuestNames(parsedGuestNames);
  }

  async function handleGenerateBlankBatch() {
    const qty = Math.min(250, Math.max(1, Number(batchQuantity) || 1));
    await generateCardsWithGuestNames(Array.from({ length: qty }, () => null));
  }

  async function handleSaveGuestName(cartaoId: number | string) {
    try {
      const { error } = await supabase
        .from('cartoes')
        .update({ nome_convidado: guestNameInput.trim() || null })
        .eq('id', cartaoId);
      if (error) throw new Error(error.message);
      setEditingGuestCardId(null);
      await onRefresh();
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : 'Erro ao atualizar nome do convidado.'
      );
    }
  }

  function openEditMissionsModal(item: PrintableCardData) {
    setEditingMissionsCard(item);
    setSelectedMissionIds(item.missoes.map((m) => String(m.id)));
  }

  function toggleMissionSelection(idStr: string) {
    setSelectedMissionIds((prev) => {
      if (prev.includes(idStr)) {
        return prev.filter((item) => item !== idStr);
      }
      if (prev.length >= 6) {
        return [...prev.slice(1), idStr];
      }
      return [...prev, idStr];
    });
  }

  async function handleSaveCardMissions() {
    if (!editingMissionsCard) return;
    if (selectedMissionIds.length < 3 || selectedMissionIds.length > 6) {
      setStatusMsg('Selecione entre 3 e 6 missões para este cartão.');
      return;
    }

    setGenerating(true);
    try {
      const cardId = editingMissionsCard.cartao.id;
      const { error: delErr } = await supabase
        .from('cartoes_missoes')
        .delete()
        .eq('cartao_id', cardId);
      if (delErr) throw new Error(delErr.message);

      const newLinks = selectedMissionIds.map((mId, idx) => {
        const matched = missionMap.get(mId);
        return {
          cartao_id: cardId,
          missao_id: matched ? matched.id : mId,
          ordem: idx + 1,
        };
      });

      const { error: insErr } = await supabase
        .from('cartoes_missoes')
        .insert(newLinks);
      if (insErr) throw new Error(insErr.message);

      setEditingMissionsCard(null);
      await onRefresh();
      setStatusMsg(
        `Missões do Agente Nº ${editingMissionsCard.cartao.numero_agente} atualizadas (${selectedMissionIds.length} missões)!`
      );
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : 'Erro ao atualizar missões do cartão.'
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleDeleteCard(cartao: Cartao) {
    if (
      !window.confirm(
        `Excluir o cartão Agente Nº ${cartao.numero_agente} (${cartao.codigo})?`
      )
    ) {
      return;
    }

    try {
      await supabase.from('cartoes_missoes').delete().eq('cartao_id', cartao.id);
      await supabase.from('envios').delete().eq('cartao_id', cartao.id);
      const { error } = await supabase.from('cartoes').delete().eq('id', cartao.id);
      if (error) throw new Error(error.message);
      await onRefresh();
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : 'Erro ao excluir cartão.'
      );
    }
  }

  async function handleDownloadPng(item: PrintableCardData) {
    const idStr = String(item.cartao.id);
    setPngBusyId(idStr);
    try {
      await downloadSingleCardPng(
        item,
        config.nomes_noivos,
        config.data_casamento,
        designStyle
      );
    } finally {
      setPngBusyId(null);
    }
  }

  async function handleDownloadAllPngZip() {
    if (cardsForPrintAndExport.length === 0 || zipProgress) return;
    setZipProgress({ done: 0, total: cardsForPrintAndExport.length });
    try {
      await downloadAllCardsPngZip(
        cardsForPrintAndExport,
        config.nomes_noivos,
        config.data_casamento,
        designStyle,
        (done, total) => setZipProgress({ done, total })
      );
    } finally {
      setZipProgress(null);
    }
  }

  async function handleDownloadDisplayPng() {
    const opt =
      TABLE_DISPLAY_OPTIONS.find((o) => o.route === displayRoute) ??
      TABLE_DISPLAY_OPTIONS[0];
    setDisplayPngBusy(true);
    try {
      await downloadTableDisplayPng(
        opt,
        config.nomes_noivos,
        config.data_casamento,
        designStyle
      );
    } finally {
      setDisplayPngBusy(false);
    }
  }

  function handlePrintCards() {
    setPrintMode('cards');
    window.setTimeout(() => window.print(), 80);
  }

  function handlePrintDisplays() {
    setPrintMode('displays');
    window.setTimeout(() => window.print(), 80);
  }

  const displayPages = useMemo(() => {
    const count = Math.min(40, Math.max(2, Number(displayCopies) || 2));
    const list = Array.from({ length: count }, (_, idx) => idx);
    const pages: number[][] = [];
    for (let i = 0; i < list.length; i += 2) {
      pages.push(list.slice(i, i + 2));
    }
    return pages;
  }, [displayCopies]);

  const statusBadge = (status: CardProgressStatus) => {
    if (status === 'concluido') {
      return {
        label: 'Concluído',
        cls: 'bg-olive-soft text-olive border-olive/30',
      };
    }
    if (status === 'em_andamento') {
      return {
        label: 'Em andamento',
        cls: 'bg-amber-50 text-amber-800 border-amber-200',
      };
    }
    return {
      label: 'Não acessou',
      cls: 'bg-paper text-warmgray border-hairline',
    };
  };

  return (
    <>
      <div className="no-print space-y-6">
        {/* Gerador em Massa + Estilo de Papelaria */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial lg:col-span-2">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
              <div>
                <p className="micro-label">GERADOR EM MASSA DE CARTÕES</p>
                <h2 className="font-editorial mt-1 text-2xl font-medium italic text-ink">
                  Convidados &amp; Cartões com QR Code
                </h2>
              </div>

              {/* Seletor de missões por cartão (3, 4, 5 ou 6) */}
              <div className="shrink-0">
                <span className="micro-label block sm:text-right">
                  Missões por cartão
                </span>
                <div className="mt-1.5 inline-flex rounded-xl border border-hairline bg-paper p-1">
                  {MISSIONS_PER_CARD_OPTIONS.map((opt) => {
                    const active = missionsPerCard === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setMissionsPerCard(opt)}
                        className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                          active
                            ? 'bg-olive text-white shadow-sm'
                            : 'text-warmgray hover:text-ink'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Alternador de modo: Lista de Convidados vs Avulsos */}
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setGeneratorMode('lista')}
                className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-semibold transition ${
                  generatorMode === 'lista'
                    ? 'bg-ink text-white'
                    : 'border border-hairline bg-paper/70 text-warmgray hover:text-ink'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                Importar Lista de Convidados
              </button>

              <button
                type="button"
                onClick={() => setGeneratorMode('avulsos')}
                className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-semibold transition ${
                  generatorMode === 'avulsos'
                    ? 'bg-ink text-white'
                    : 'border border-hairline bg-paper/70 text-warmgray hover:text-ink'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                Cartões Avulsos (sem nome)
              </button>
            </div>

            {generatorMode === 'lista' ? (
              <div className="mt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs text-warmgray">
                    Cole os nomes dos convidados abaixo (um nome por linha):
                  </label>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      parsedGuestNames.length > 0
                        ? 'bg-olive-soft text-olive'
                        : 'bg-paper text-warmgray'
                    }`}
                  >
                    {parsedGuestNames.length}{' '}
                    {parsedGuestNames.length === 1 ? 'convidado' : 'convidados'}
                  </span>
                </div>

                <textarea
                  rows={6}
                  value={guestListText}
                  onChange={(e) => setGuestListText(e.target.value)}
                  placeholder={
                    'Tio Marcos\nTia Cláudia\nMariana Silva\nPedro Henrique\n...'
                  }
                  className="w-full rounded-2xl border border-hairline bg-paper/60 p-3.5 text-sm leading-relaxed text-ink placeholder:text-warmgray/60 focus:border-olive focus:bg-white focus:outline-none"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[11px] text-warmgray">
                    Será criado 1 cartão único por linha já com o nome impresso e{' '}
                    {missionsPerCard} missões sorteadas de forma equilibrada.
                  </p>
                  <button
                    type="button"
                    disabled={generating || parsedGuestNames.length === 0}
                    onClick={handleGenerateFromGuestList}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-olive px-5 py-3 text-xs font-semibold uppercase tracking-[0.15em] text-white transition hover:bg-olive-hover disabled:opacity-55"
                  >
                    {generating ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Plus className="h-4 w-4" />
                    )}
                    Gerar Cartões da Lista ({parsedGuestNames.length})
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <p className="text-xs leading-relaxed text-warmgray">
                  Ideal para gerar cartões extras de reserva para convidados de última
                  hora. Quando o convidado escanear o QR Code, o sistema perguntará o
                  nome dele na hora.
                </p>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <div>
                    <label className="micro-label block">
                      Quantidade de cartões avulsos
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={250}
                      value={batchQuantity}
                      onChange={(e) => setBatchQuantity(Number(e.target.value))}
                      className="mt-1.5 w-36 rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm font-semibold text-ink focus:border-olive focus:bg-white focus:outline-none"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={generating}
                    onClick={handleGenerateBlankBatch}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-olive px-5 py-3 text-xs font-semibold uppercase tracking-[0.15em] text-white transition hover:bg-olive-hover disabled:opacity-60"
                  >
                    {generating ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Plus className="h-4 w-4" />
                    )}
                    Gerar Cartões Avulsos
                  </button>
                </div>
              </div>
            )}

            {activeMissions.length < missionsPerCard && (
              <p className="mt-3 flex items-center gap-1.5 text-xs text-olive">
                <Sparkles className="h-3.5 w-3.5" />
                Menos de {missionsPerCard} missões ativas: ao gerar, as 40 missões
                prontas serão carregadas automaticamente.
              </p>
            )}
          </div>

          {/* Seletor de Estilo de Papelaria */}
          <div className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial">
            <p className="micro-label">ESTILO DE PAPELARIA</p>
            <h3 className="font-editorial mt-1 text-2xl font-medium italic text-ink">
              Design do Cartão
            </h3>
            <div className="mt-3 space-y-2">
              {CARD_DESIGN_STYLES.map((style) => {
                const active = designStyle === style.id;
                return (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => onChangeDesignStyle(style.id)}
                    className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition ${
                      active
                        ? 'border-olive bg-olive-soft/70 text-ink'
                        : 'border-hairline bg-paper/50 text-warmgray hover:text-ink'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-semibold text-ink">{style.label}</p>
                      <p className="text-[11px] text-warmgray">{style.description}</p>
                    </div>
                    {active && <Check className="h-4 w-4 shrink-0 text-olive" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {statusMsg && (
          <div className="flex items-center justify-between rounded-2xl border border-olive/30 bg-olive-soft px-4 py-3 text-xs font-medium text-olive">
            <span>{statusMsg}</span>
            <button type="button" onClick={() => setStatusMsg('')}>
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Barra de Impressão A4 e Exportação Cricut */}
        <div className="flex flex-col justify-between gap-4 rounded-3xl border border-hairline bg-card p-5 shadow-editorial lg:flex-row lg:items-center">
          <div>
            <p className="micro-label">IMPRESSÃO A4 &amp; CRICUT DESIGN SPACE</p>
            <p className="mt-1 text-sm text-ink">
              <strong>{cardsForPrintAndExport.length}</strong> cartões no lote de
              impressão ({a4Pages.length}{' '}
              {a4Pages.length === 1 ? 'folha A4' : 'folhas A4'} com 4 cartões por
              folha e guias pontilhadas)
            </p>
            {isFilterActive && (
              <div className="mt-2 flex items-center gap-2 text-xs">
                <span className="text-warmgray">Escopo da impressão/PNGs:</span>
                <button
                  type="button"
                  onClick={() => setPrintScope('todos')}
                  className={`rounded-full px-2.5 py-0.5 font-medium ${
                    printScope === 'todos'
                      ? 'bg-ink text-white'
                      : 'border border-hairline bg-paper text-warmgray'
                  }`}
                >
                  Todos ({enrichedCards.length})
                </button>
                <button
                  type="button"
                  onClick={() => setPrintScope('filtrados')}
                  className={`rounded-full px-2.5 py-0.5 font-medium ${
                    printScope === 'filtrados'
                      ? 'bg-ink text-white'
                      : 'border border-hairline bg-paper text-warmgray'
                  }`}
                >
                  Apenas filtrados ({filteredCards.length})
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={cardsForPrintAndExport.length === 0}
              onClick={() => setShowPrintPreview((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-hairline bg-paper/70 px-3.5 py-2.5 text-xs font-semibold text-ink transition hover:border-olive/50 disabled:opacity-50"
            >
              <Eye className="h-4 w-4 text-olive" />
              {showPrintPreview ? 'Ocultar Prévia A4' : 'Prévia Folha A4'}
            </button>

            <button
              type="button"
              disabled={cardsForPrintAndExport.length === 0 || Boolean(zipProgress)}
              onClick={handleDownloadAllPngZip}
              className="inline-flex items-center gap-1.5 rounded-xl border border-hairline bg-paper/70 px-3.5 py-2.5 text-xs font-semibold text-ink transition hover:border-olive/50 disabled:opacity-50"
            >
              {zipProgress ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-olive" />
                  PNGs ({zipProgress.done}/{zipProgress.total})
                </>
              ) : (
                <>
                  <FileArchive className="h-4 w-4 text-olive" />
                  Baixar PNGs Cricut (.zip)
                </>
              )}
            </button>

            <button
              type="button"
              disabled={cardsForPrintAndExport.length === 0}
              onClick={handlePrintCards}
              className="inline-flex items-center gap-1.5 rounded-xl bg-olive px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-olive-hover disabled:opacity-50"
            >
              <Printer className="h-4 w-4" />
              Imprimir Folhas A4
            </button>
          </div>
        </div>

        {/* Seção Displays de Mesa A5 (2 por folha A4) */}
        <div className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <p className="micro-label">DISPLAYS DE MESA (FORMATO A5 — 2 POR FOLHA A4)</p>
              <h3 className="font-editorial mt-1 text-2xl font-medium italic text-ink">
                Placas de Mesa com QR Code
              </h3>
              <p className="mt-1 text-xs text-warmgray">
                Imprima placas A5 (2 por folha A4 paisagem com linha de corte) no
                mesmo estilo visual dos cartões para colocar nas mesas.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowDisplayPreview((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-hairline bg-paper/70 px-3.5 py-2.5 text-xs font-semibold text-ink transition hover:border-olive/50"
              >
                <Eye className="h-4 w-4 text-olive" />
                {showDisplayPreview ? 'Ocultar Prévia A5' : 'Prévia Display A5'}
              </button>

              <button
                type="button"
                disabled={displayPngBusy}
                onClick={handleDownloadDisplayPng}
                className="inline-flex items-center gap-1.5 rounded-xl border border-hairline bg-paper/70 px-3.5 py-2.5 text-xs font-semibold text-ink transition hover:border-olive/50 disabled:opacity-50"
              >
                {displayPngBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin text-olive" />
                ) : (
                  <Download className="h-4 w-4 text-olive" />
                )}
                PNG A5 Alta Res.
              </button>

              <button
                type="button"
                onClick={handlePrintDisplays}
                className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-olive"
              >
                <Printer className="h-4 w-4" />
                Imprimir Displays A5
              </button>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-4 border-t border-hairline pt-4 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className="micro-label block">Destino do QR Code no Display</label>
              <div className="mt-2 flex flex-wrap gap-2">
                {TABLE_DISPLAY_OPTIONS.map((opt) => {
                  const active = displayRoute === opt.route;
                  return (
                    <button
                      key={opt.route}
                      type="button"
                      onClick={() => setDisplayRoute(opt.route)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                        active
                          ? 'bg-olive text-white shadow-sm'
                          : 'border border-hairline bg-paper/70 text-warmgray hover:text-ink'
                      }`}
                    >
                      {opt.title} ({opt.route})
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="micro-label block">Quantidade de displays</label>
              <input
                type="number"
                min={2}
                max={40}
                step={2}
                value={displayCopies}
                onChange={(e) => setDisplayCopies(Number(e.target.value))}
                className="mt-1.5 w-28 rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-sm font-semibold text-ink focus:border-olive focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {showDisplayPreview && (
            <div className="mt-5 rounded-2xl border border-hairline bg-paper p-5">
              <p className="micro-label mb-3">
                PRÉVIA DE IMPRESSÃO (2 DISPLAYS A5 POR FOLHA A4)
              </p>
              <div className="mx-auto grid max-w-[780px] grid-cols-1 gap-0 rounded-lg border border-hairline bg-white p-4 shadow-editorial sm:grid-cols-2">
                {[0, 1].map((idx) => (
                  <div key={idx} className="border border-dashed border-[#C7C0B5] p-3">
                    <PrintableTableDisplay
                      targetRoute={displayRoute}
                      nomesNoivos={config.nomes_noivos}
                      dataCasamento={config.data_casamento}
                      designStyle={designStyle}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Prévia visual em tela da folha A4 (opcional) */}
        {showPrintPreview && cardsForPrintAndExport.length > 0 && (
          <div className="space-y-6 rounded-3xl border border-hairline bg-paper p-6">
            <div className="flex items-center justify-between">
              <p className="micro-label">
                PRÉVIA DE IMPRESSÃO A4 (4 CARTÕES POR FOLHA COM LINHA DE CORTE)
              </p>
              <button
                type="button"
                onClick={handlePrintCards}
                className="text-xs font-semibold text-olive underline"
              >
                Imprimir agora
              </button>
            </div>
            <div className="space-y-6 overflow-x-auto">
              {a4Pages.slice(0, 3).map((pageCards, pageIdx) => (
                <div
                  key={pageIdx}
                  className="mx-auto grid w-full max-w-[780px] grid-cols-1 gap-0 rounded-lg border border-hairline bg-white p-4 shadow-editorial sm:grid-cols-2"
                >
                  {pageCards.map((item) => (
                    <div
                      key={String(item.cartao.id)}
                      className="border border-dashed border-[#C7C0B5] p-3"
                    >
                      <PrintableWeddingCard
                        cartao={item.cartao}
                        missoes={item.missoes}
                        nomesNoivos={config.nomes_noivos}
                        dataCasamento={config.data_casamento}
                        designStyle={designStyle}
                      />
                    </div>
                  ))}
                </div>
              ))}
              {a4Pages.length > 3 && (
                <p className="text-center text-xs text-warmgray">
                  Mostrando as 3 primeiras folhas na prévia. Todas as {a4Pages.length}{' '}
                  folhas serão enviadas na impressão A4.
                </p>
              )}
            </div>
          </div>
        )}

        {/* Lista de cartões gerados + Busca e Filtro por Status */}
        <div className="rounded-3xl border border-hairline bg-card p-5 shadow-editorial">
          <div className="flex flex-col gap-4 border-b border-hairline pb-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h3 className="font-editorial text-2xl font-medium italic text-ink">
                Cartões Gerados ({cartoes.length})
              </h3>

              <div className="relative sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-warmgray" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar convidado, agente ou código..."
                  className="w-full rounded-xl border border-hairline bg-paper/60 py-2 pl-9 pr-3 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {/* Filtros por Status de Envio */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'todos', label: `Todos (${statusCounts.todos})` },
                  { id: 'concluido', label: `Concluído (${statusCounts.concluido})` },
                  {
                    id: 'em_andamento',
                    label: `Em andamento (${statusCounts.em_andamento})`,
                  },
                  {
                    id: 'nao_acessou',
                    label: `Não acessou (${statusCounts.nao_acessou})`,
                  },
                ] as const
              ).map((pill) => {
                const active = statusFilter === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setStatusFilter(pill.id)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'bg-olive text-white shadow-sm'
                        : 'border border-hairline bg-paper/60 text-warmgray hover:text-ink'
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredCards.length === 0 ? (
            <p className="py-10 text-center text-sm text-warmgray">
              {cartoes.length === 0
                ? 'Nenhum cartão gerado ainda. Cole sua lista de convidados ou gere cartões avulsos acima!'
                : 'Nenhum cartão corresponde à busca ou ao filtro selecionado.'}
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredCards.map((item) => {
                const {
                  cartao,
                  missoes: cardMissions,
                  status,
                  mainCaptured,
                  extrasCount,
                } = item;
                const isEditingGuest = editingGuestCardId === cartao.id;
                const isPngBusy = pngBusyId === String(cartao.id);
                const badge = statusBadge(status);

                return (
                  <div
                    key={String(cartao.id)}
                    className="flex flex-col justify-between rounded-2xl border border-hairline bg-paper/45 p-4 transition hover:border-olive/35"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="micro-label">
                              AGENTE Nº {cartao.numero_agente}
                            </span>
                            <span
                              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}
                            >
                              {badge.label}
                            </span>
                            <span className="text-[11px] font-medium text-warmgray">
                              {mainCaptured}/{cardMissions.length || 5}
                              {extrasCount > 0 ? ` · +${extrasCount} extra` : ''}
                            </span>
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            <span className="rounded-md border border-hairline bg-white px-2 py-0.5 font-mono text-xs font-semibold tracking-wider text-ink">
                              {cartao.codigo}
                            </span>
                            {isEditingGuest ? (
                              <div className="flex items-center gap-1">
                                <input
                                  type="text"
                                  value={guestNameInput}
                                  onChange={(e) => setGuestNameInput(e.target.value)}
                                  placeholder="Nome do convidado"
                                  className="w-40 rounded-lg border border-olive bg-white px-2 py-1 text-xs text-ink focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSaveGuestName(cartao.id)}
                                  className="rounded-lg bg-olive p-1 text-white"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingGuestCardId(null)}
                                  className="rounded-lg border border-hairline bg-white p-1 text-warmgray"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingGuestCardId(cartao.id);
                                  setGuestNameInput(cartao.nome_convidado || '');
                                }}
                                className="inline-flex items-center gap-1 text-xs font-medium text-ink hover:text-olive"
                              >
                                {cartao.nome_convidado || (
                                  <span className="italic text-warmgray">
                                    Cartão avulso (sem nome)
                                  </span>
                                )}
                                <Pencil className="h-3 w-3 text-warmgray" />
                              </button>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          title="Excluir cartão"
                          onClick={() => handleDeleteCard(cartao)}
                          className="rounded-lg p-1.5 text-warmgray transition hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <ul className="mt-3 space-y-1 border-t border-hairline/70 pt-2.5 text-xs text-ink">
                        {cardMissions.map((m, idx) => (
                          <li key={String(m.id)} className="flex items-start gap-1.5">
                            <span className="font-semibold text-olive">
                              {idx + 1}.
                            </span>
                            <span className="line-clamp-1">{m.titulo}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-hairline/70 pt-3">
                      <a
                        href={`/m/${cartao.codigo}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl border border-hairline bg-white px-2.5 py-1.5 text-[11px] font-medium text-ink transition hover:border-olive/40"
                      >
                        <ExternalLink className="h-3 w-3 text-olive" />
                        Testar link
                      </a>

                      <button
                        type="button"
                        onClick={() => openEditMissionsModal(item)}
                        className="inline-flex items-center gap-1 rounded-xl border border-hairline bg-white px-2.5 py-1.5 text-[11px] font-medium text-ink transition hover:border-olive/40"
                      >
                        <RefreshCw className="h-3 w-3 text-olive" />
                        Trocar missões ({cardMissions.length})
                      </button>

                      <button
                        type="button"
                        disabled={isPngBusy}
                        onClick={() => handleDownloadPng(item)}
                        className="ml-auto inline-flex items-center gap-1 rounded-xl bg-olive-soft px-3 py-1.5 text-[11px] font-semibold text-olive transition hover:bg-olive hover:text-white disabled:opacity-60"
                      >
                        {isPngBusy ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Download className="h-3 w-3" />
                        )}
                        PNG Cricut
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Modal para trocar missões (3 a 6) de um cartão */}
        {editingMissionsCard && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-[2px]">
            <div className="flex max-h-[85dvh] w-full max-w-lg flex-col rounded-3xl border border-hairline bg-card p-6 shadow-editorial-lg">
              <div className="flex items-start justify-between">
                <div>
                  <p className="micro-label">
                    AGENTE Nº {editingMissionsCard.cartao.numero_agente} ·{' '}
                    {editingMissionsCard.cartao.codigo}
                    {editingMissionsCard.cartao.nome_convidado
                      ? ` · ${editingMissionsCard.cartao.nome_convidado}`
                      : ''}
                  </p>
                  <h3 className="font-editorial mt-1 text-2xl font-medium italic text-ink">
                    Selecionar missões (3 a 6)
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingMissionsCard(null)}
                  className="rounded-full p-1 text-warmgray hover:bg-paper"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <p className="mt-1 text-xs text-warmgray">
                Selecionadas: <strong>{selectedMissionIds.length}</strong> (mínimo 3,
                máximo 6)
              </p>

              <div className="mt-4 flex-1 space-y-1.5 overflow-y-auto pr-1">
                {missoes.map((m) => {
                  const idStr = String(m.id);
                  const checked = selectedMissionIds.includes(idStr);
                  return (
                    <button
                      key={idStr}
                      type="button"
                      onClick={() => toggleMissionSelection(idStr)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left text-xs transition ${
                        checked
                          ? 'border-olive bg-olive-soft/70 font-medium text-ink'
                          : 'border-hairline bg-paper/40 text-warmgray hover:text-ink'
                      }`}
                    >
                      <span>{m.titulo}</span>
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                          checked
                            ? 'border-olive bg-olive text-white'
                            : 'border-hairline bg-white'
                        }`}
                      >
                        {checked && <Check className="h-3 w-3" />}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-5 flex justify-end gap-2 border-t border-hairline pt-4">
                <button
                  type="button"
                  onClick={() => setEditingMissionsCard(null)}
                  className="rounded-xl border border-hairline px-4 py-2 text-xs font-medium text-warmgray"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={
                    selectedMissionIds.length < 3 ||
                    selectedMissionIds.length > 6 ||
                    generating
                  }
                  onClick={handleSaveCardMissions}
                  className="rounded-xl bg-olive px-5 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-white disabled:opacity-50"
                >
                  Salvar Missões ({selectedMissionIds.length})
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Container exclusivo para impressão A4 (Cartões 4/folha OU Displays A5 2/folha) */}
      <div className="print-only-container">
        {printMode === 'cards'
          ? a4Pages.map((pageCards, pageIdx) => (
              <div key={pageIdx} className="print-a4-sheet">
                {pageCards.map((item) => (
                  <div key={String(item.cartao.id)} className="print-card-cell">
                    <PrintableWeddingCard
                      cartao={item.cartao}
                      missoes={item.missoes}
                      nomesNoivos={config.nomes_noivos}
                      dataCasamento={config.data_casamento}
                      designStyle={designStyle}
                      compact
                    />
                  </div>
                ))}
              </div>
            ))
          : displayPages.map((pair, pageIdx) => (
              <div key={pageIdx} className="print-a5-display-sheet">
                {pair.map((copyIdx) => (
                  <div key={copyIdx} className="print-a5-cell">
                    <PrintableTableDisplay
                      targetRoute={displayRoute}
                      nomesNoivos={config.nomes_noivos}
                      dataCasamento={config.data_casamento}
                      designStyle={designStyle}
                      compact
                    />
                  </div>
                ))}
              </div>
            ))}
      </div>
    </>
  );
}
