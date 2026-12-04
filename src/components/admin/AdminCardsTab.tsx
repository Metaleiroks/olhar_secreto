import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckSquare,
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
  Square,
  Tag,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  CardDesignStyle,
  Cartao,
  CartaoMissao,
  ConfiguracaoCasamento,
  Convidado,
  Envio,
  Missao,
} from '../../types/database';
import {
  CARD_DESIGN_STYLES,
  distributeBalancedMissions,
  downloadAllCardsPngZip,
  downloadFavorTagPng,
  downloadSingleCardPng,
  downloadTableDisplayPng,
  generateUniqueShortCode,
  type PrintableCardData,
} from '../../lib/cardGenerator';
import { MISSOES_PRONTAS_CASAMENTO } from '../../data/presetMissions';
import { buildEventUrl } from '../../lib/eventoScope';
import { supabase } from '../../lib/supabase';
import { PrintableWeddingCard } from '../PrintableWeddingCard';
import {
  PrintableTableDisplay,
  TABLE_DISPLAY_OPTIONS,
  type TableDisplayTarget,
} from '../PrintableTableDisplay';
import {
  PrintableFavorTag,
  type FavorTagShape,
} from '../PrintableFavorTag';

type GeneratorMode = 'convidados' | 'lista' | 'avulsos';
type CardProgressStatus = 'concluido' | 'em_andamento' | 'nao_acessou';
type StatusFilter = 'todos' | CardProgressStatus;

interface EnrichedCardData extends PrintableCardData {
  status: CardProgressStatus;
  mainCaptured: number;
  extrasCount: number;
  totalSent: number;
}

interface AdminCardsTabProps {
  eventoId: string;
  eventoSlug: string;
  config: ConfiguracaoCasamento;
  cartoes: Cartao[];
  cartaoMissoes: CartaoMissao[];
  missoes: Missao[];
  envios: Envio[];
  convidados: Convidado[];
  designStyle: CardDesignStyle;
  onChangeDesignStyle: (style: CardDesignStyle) => void;
  onRefresh: () => Promise<void>;
}

const MISSIONS_PER_CARD_OPTIONS = [3, 4, 5, 6] as const;

export function AdminCardsTab({
  eventoId,
  eventoSlug,
  config,
  cartoes,
  cartaoMissoes,
  missoes,
  envios,
  convidados,
  designStyle,
  onChangeDesignStyle,
  onRefresh,
}: AdminCardsTabProps) {
  const [generatorMode, setGeneratorMode] = useState<GeneratorMode>('convidados');
  const [guestImportFilter, setGuestImportFilter] = useState<'confirmados' | 'todos'>(
    'confirmados'
  );
  const [guestListText, setGuestListText] = useState('');
  const [batchQuantity, setBatchQuantity] = useState(15);
  const [missionsPerCard, setMissionsPerCard] = useState<number>(5);

  const [generating, setGenerating] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('todos');
  const [printScope, setPrintScope] = useState<'todos' | 'filtrados'>('todos');
  const [showPrintPreview, setShowPrintPreview] = useState(false);

  // Seleção em massa e confirmação de exclusão
  const [selectedCardIds, setSelectedCardIds] = useState<Set<string>>(new Set());
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState<
    null | 'selected' | 'all'
  >(null);
  const [deletingBulk, setDeletingBulk] = useState(false);

  // Displays de Mesa A5 e Tags de Lembrancinha
  const [printMode, setPrintMode] = useState<'cards' | 'displays' | 'tags'>('cards');
  const [displayRoute, setDisplayRoute] = useState<TableDisplayTarget>('/cardapio');
  const [displayCopies, setDisplayCopies] = useState(2);
  const [showDisplayPreview, setShowDisplayPreview] = useState(false);
  const [displayPngBusy, setDisplayPngBusy] = useState(false);

  const [tagShape, setTagShape] = useState<FavorTagShape>('redonda');
  const [tagCopies, setTagCopies] = useState(12);
  const [showTagPreview, setShowTagPreview] = useState(false);
  const [tagPngBusy, setTagPngBusy] = useState(false);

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

  // Convidados da aba Convidados que ainda não têm cartão
  const eligibleGuestsAll = useMemo(
    () =>
      convidados.filter(
        (g) => !g.cartao_id && g.status_rsvp !== 'Recusado'
      ),
    [convidados]
  );

  const eligibleGuestsConfirmed = useMemo(
    () =>
      convidados.filter(
        (g) => !g.cartao_id && g.status_rsvp === 'Confirmado'
      ),
    [convidados]
  );

  const guestsToImport =
    guestImportFilter === 'confirmados'
      ? eligibleGuestsConfirmed
      : eligibleGuestsAll;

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

  const a4Pages = useMemo(() => {
    const pages: PrintableCardData[][] = [];
    for (let i = 0; i < cardsForPrintAndExport.length; i += 4) {
      pages.push(cardsForPrintAndExport.slice(i, i + 4));
    }
    return pages;
  }, [cardsForPrintAndExport]);

  const displayPages = useMemo(() => {
    const count = Math.min(40, Math.max(2, Number(displayCopies) || 2));
    const list = Array.from({ length: count }, (_, idx) => idx);
    const pages: number[][] = [];
    for (let i = 0; i < list.length; i += 2) {
      pages.push(list.slice(i, i + 2));
    }
    return pages;
  }, [displayCopies]);

  const tagPages = useMemo(() => {
    const count = Math.min(120, Math.max(12, Number(tagCopies) || 12));
    const list = Array.from({ length: count }, (_, idx) => idx);
    const pages: number[][] = [];
    for (let i = 0; i < list.length; i += 12) {
      pages.push(list.slice(i, i + 12));
    }
    return pages;
  }, [tagCopies]);

  const allVisibleSelected =
    filteredCards.length > 0 &&
    filteredCards.every((item) => selectedCardIds.has(String(item.cartao.id)));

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

  async function generateCardsForEntries(
    entries: { nome: string | null; convidadoId?: string }[]
  ) {
    if (entries.length === 0) return;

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

      const newCardsPayload = entries.map((entry, idx) => ({
        codigo: generateUniqueShortCode(existingCodes),
        numero_agente: maxAgent + idx + 1,
        nome_convidado: entry.nome,
        evento_id: eventoId,
      }));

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

      // Vincula convidados.cartao_id quando os cartões vieram da aba Convidados
      const guestLinks = entries
        .map((entry, idx) => ({
          convidadoId: entry.convidadoId,
          cartaoId: orderedInserted[idx]?.id,
        }))
        .filter(
          (pair): pair is { convidadoId: string; cartaoId: number | string } =>
            Boolean(pair.convidadoId && pair.cartaoId)
        );

      if (guestLinks.length > 0) {
        await Promise.all(
          guestLinks.map((pair) =>
            supabase
              .from('convidados')
              .update({ cartao_id: pair.cartaoId })
              .eq('id', pair.convidadoId)
          )
        );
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

  async function handleImportFromGuestsTab() {
    if (guestsToImport.length === 0) {
      setStatusMsg('Não há convidados elegíveis sem cartão neste filtro.');
      return;
    }
    await generateCardsForEntries(
      guestsToImport.map((g) => ({ nome: g.nome, convidadoId: g.id }))
    );
  }

  async function handleGenerateFromManualList() {
    if (parsedGuestNames.length === 0) {
      setStatusMsg('Cole ao menos 1 nome na lista.');
      return;
    }
    await generateCardsForEntries(
      parsedGuestNames.map((nome) => ({ nome }))
    );
  }

  async function handleGenerateBlankBatch() {
    const qty = Math.min(250, Math.max(1, Number(batchQuantity) || 1));
    await generateCardsForEntries(
      Array.from({ length: qty }, () => ({ nome: null }))
    );
  }

  async function deleteCardsBatch(ids: (number | string)[]) {
    if (ids.length === 0) return;
    setDeletingBulk(true);
    setStatusMsg('');
    try {
      for (let i = 0; i < ids.length; i += 100) {
        const chunk = ids.slice(i, i + 100);
        await supabase
          .from('convidados')
          .update({ cartao_id: null })
          .in('cartao_id', chunk);
        await supabase
          .from('quiz_respostas')
          .update({ cartao_id: null })
          .in('cartao_id', chunk);
        await supabase.from('envios').delete().in('cartao_id', chunk);
        await supabase.from('cartoes_missoes').delete().in('cartao_id', chunk);
        const { error } = await supabase.from('cartoes').delete().in('id', chunk);
        if (error) throw new Error(error.message);
      }
      setSelectedCardIds(new Set());
      setBulkDeleteConfirm(null);
      await onRefresh();
      setStatusMsg(
        `${ids.length} ${
          ids.length === 1 ? 'cartão excluído' : 'cartões excluídos'
        } com sucesso.`
      );
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : 'Erro ao excluir cartões em massa.'
      );
    } finally {
      setDeletingBulk(false);
    }
  }

  function toggleCardSelection(idStr: string) {
    setSelectedCardIds((prev) => {
      const next = new Set(prev);
      if (next.has(idStr)) next.delete(idStr);
      else next.add(idStr);
      return next;
    });
  }

  function handleToggleSelectAllVisible() {
    if (allVisibleSelected) {
      setSelectedCardIds(new Set());
    } else {
      setSelectedCardIds(
        new Set(filteredCards.map((item) => String(item.cartao.id)))
      );
    }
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

  async function handleDeleteSingleCard(cartao: Cartao) {
    if (
      !window.confirm(
        `Excluir o cartão Agente Nº ${cartao.numero_agente} (${cartao.codigo})?`
      )
    ) {
      return;
    }
    await deleteCardsBatch([cartao.id]);
  }

  async function handleDownloadPng(item: PrintableCardData) {
    const idStr = String(item.cartao.id);
    setPngBusyId(idStr);
    try {
      await downloadSingleCardPng(
        item,
        config.nomes_noivos,
        config.data_casamento,
        designStyle,
        eventoSlug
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
        (done, total) => setZipProgress({ done, total }),
        eventoSlug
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
        designStyle,
        window.location.origin,
        eventoSlug
      );
    } finally {
      setDisplayPngBusy(false);
    }
  }

  async function handleDownloadFavorTagPng() {
    setTagPngBusy(true);
    try {
      await downloadFavorTagPng(
        config.nomes_noivos,
        tagShape,
        designStyle,
        window.location.origin,
        eventoSlug
      );
    } finally {
      setTagPngBusy(false);
    }
  }

  function handlePrintMode(mode: 'cards' | 'displays' | 'tags') {
    setPrintMode(mode);
    window.setTimeout(() => window.print(), 90);
  }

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

            {/* Alternador de modo */}
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setGeneratorMode('convidados')}
                className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-semibold transition ${
                  generatorMode === 'convidados'
                    ? 'bg-olive text-white shadow-sm'
                    : 'border border-hairline bg-paper/70 text-warmgray hover:text-ink'
                }`}
              >
                <UserCheck className="h-3.5 w-3.5" />
                Importar da Aba Convidados
              </button>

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
                Colar Lista Manual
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

            {generatorMode === 'convidados' && (
              <div className="mt-4 space-y-4 rounded-2xl border border-hairline bg-paper/55 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      Sincronizado com a aba Convidados &amp; Mesas
                    </p>
                    <p className="text-xs text-warmgray">
                      Gera 1 cartão único para cada convidado sem cartão e vincula
                      automaticamente no cadastro.
                    </p>
                  </div>
                  <span className="rounded-full bg-olive-soft px-3 py-1 text-xs font-semibold text-olive">
                    {guestsToImport.length}{' '}
                    {guestsToImport.length === 1
                      ? 'convidado pronto'
                      : 'convidados prontos'}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setGuestImportFilter('confirmados')}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                      guestImportFilter === 'confirmados'
                        ? 'bg-ink text-white'
                        : 'border border-hairline bg-white text-warmgray hover:text-ink'
                    }`}
                  >
                    Apenas Confirmados sem cartão ({eligibleGuestsConfirmed.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setGuestImportFilter('todos')}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                      guestImportFilter === 'todos'
                        ? 'bg-ink text-white'
                        : 'border border-hairline bg-white text-warmgray hover:text-ink'
                    }`}
                  >
                    Todos sem cartão ({eligibleGuestsAll.length})
                  </button>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={generating || guestsToImport.length === 0}
                    onClick={handleImportFromGuestsTab}
                    className="inline-flex items-center gap-2 rounded-2xl bg-olive px-5 py-3 text-xs font-semibold uppercase tracking-[0.15em] text-white transition hover:bg-olive-hover disabled:opacity-55"
                  >
                    {generating ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Plus className="h-4 w-4" />
                    )}
                    Gerar Cartões da Aba Convidados ({guestsToImport.length})
                  </button>
                </div>
              </div>
            )}

            {generatorMode === 'lista' && (
              <div className="mt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs text-warmgray">
                    Cole nomes manualmente (um nome por linha):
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
                  rows={5}
                  value={guestListText}
                  onChange={(e) => setGuestListText(e.target.value)}
                  placeholder={'Tio Marcos\nTia Cláudia\nMariana Silva...'}
                  className="w-full rounded-2xl border border-hairline bg-paper/60 p-3.5 text-sm leading-relaxed text-ink placeholder:text-warmgray/60 focus:border-olive focus:bg-white focus:outline-none"
                />

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={generating || parsedGuestNames.length === 0}
                    onClick={handleGenerateFromManualList}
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
            )}

            {generatorMode === 'avulsos' && (
              <div className="mt-4 space-y-4">
                <p className="text-xs leading-relaxed text-warmgray">
                  Cartões extras de reserva sem nome impresso (para convidados de
                  última hora).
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
              Design Unificado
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

        {/* 1) Impressão de Cartões A4 (4 por folha) */}
        <div className="flex flex-col justify-between gap-4 rounded-3xl border border-hairline bg-card p-5 shadow-editorial lg:flex-row lg:items-center">
          <div>
            <p className="micro-label">1. CARTÕES DE MISSÃO (4 POR FOLHA A4)</p>
            <p className="mt-1 text-sm text-ink">
              <strong>{cardsForPrintAndExport.length}</strong> cartões no lote de
              impressão ({a4Pages.length}{' '}
              {a4Pages.length === 1 ? 'folha A4' : 'folhas A4'} com guias pontilhadas)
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
              onClick={() => handlePrintMode('cards')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-olive px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-olive-hover disabled:opacity-50"
            >
              <Printer className="h-4 w-4" />
              Imprimir Folhas A4
            </button>
          </div>
        </div>

        {showPrintPreview && cardsForPrintAndExport.length > 0 && (
          <div className="space-y-6 rounded-3xl border border-hairline bg-paper p-6">
            <div className="flex items-center justify-between">
              <p className="micro-label">
                PRÉVIA DE IMPRESSÃO A4 (4 CARTÕES POR FOLHA COM LINHA DE CORTE)
              </p>
              <button
                type="button"
                onClick={() => handlePrintMode('cards')}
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
            </div>
          </div>
        )}

        {/* 2) Displays de Mesa A5 (2 por folha A4) */}
        <div className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <p className="micro-label">2. DISPLAYS DE MESA (FORMATO A5 — 2 POR FOLHA A4)</p>
              <h3 className="font-editorial mt-1 text-2xl font-medium italic text-ink">
                Placas de Mesa com QR Code
              </h3>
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
                onClick={() => handlePrintMode('displays')}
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
              <label className="micro-label block">Quantidade</label>
              <input
                type="number"
                min={2}
                max={40}
                step={2}
                value={displayCopies}
                onChange={(e) => setDisplayCopies(Number(e.target.value))}
                className="mt-1.5 w-24 rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-sm font-semibold text-ink"
              />
            </div>
          </div>

          {showDisplayPreview && (
            <div className="mt-5 rounded-2xl border border-hairline bg-paper p-5">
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

        {/* 3) Tags de Lembrancinha para Cricut (12 por folha A4) */}
        <div className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <p className="micro-label">3. TAGS DE LEMBRANCINHA (12 POR FOLHA A4 · CRICUT)</p>
              <h3 className="font-editorial mt-1 flex items-center gap-2 text-2xl font-medium italic text-ink">
                <Tag className="h-5 w-5 text-olive" />
                Tags com QR Code do Álbum (/album)
              </h3>
              <p className="mt-1 text-xs text-warmgray">
                Folha A4 com 12 tags, marcação de furinho no topo, guias de corte e
                exportação individual em PNG para Cricut Design Space.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowTagPreview((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-hairline bg-paper/70 px-3.5 py-2.5 text-xs font-semibold text-ink transition hover:border-olive/50"
              >
                <Eye className="h-4 w-4 text-olive" />
                {showTagPreview ? 'Ocultar Prévia' : 'Prévia da Tag'}
              </button>

              <button
                type="button"
                disabled={tagPngBusy}
                onClick={handleDownloadFavorTagPng}
                className="inline-flex items-center gap-1.5 rounded-xl border border-hairline bg-paper/70 px-3.5 py-2.5 text-xs font-semibold text-ink transition hover:border-olive/50 disabled:opacity-50"
              >
                {tagPngBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin text-olive" />
                ) : (
                  <Download className="h-4 w-4 text-olive" />
                )}
                PNG Tag Cricut
              </button>

              <button
                type="button"
                onClick={() => handlePrintMode('tags')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-olive"
              >
                <Printer className="h-4 w-4" />
                Imprimir 12 Tags / A4
              </button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-end gap-4 border-t border-hairline pt-4">
            <div>
              <label className="micro-label block">Formato da Tag</label>
              <div className="mt-1.5 flex gap-2">
                <button
                  type="button"
                  onClick={() => setTagShape('redonda')}
                  className={`rounded-full px-4 py-1.5 text-xs font-medium ${
                    tagShape === 'redonda'
                      ? 'bg-olive text-white'
                      : 'border border-hairline bg-paper text-warmgray'
                  }`}
                >
                  Redonda 5,5 cm
                </button>
                <button
                  type="button"
                  onClick={() => setTagShape('retangular')}
                  className={`rounded-full px-4 py-1.5 text-xs font-medium ${
                    tagShape === 'retangular'
                      ? 'bg-olive text-white'
                      : 'border border-hairline bg-paper text-warmgray'
                  }`}
                >
                  Retangular 5 × 7 cm
                </button>
              </div>
            </div>

            <div>
              <label className="micro-label block">Total de Tags (múltiplo de 12)</label>
              <input
                type="number"
                min={12}
                max={120}
                step={12}
                value={tagCopies}
                onChange={(e) => setTagCopies(Number(e.target.value))}
                className="mt-1.5 w-28 rounded-xl border border-hairline bg-paper/60 px-3 py-1.5 text-sm font-semibold text-ink"
              />
            </div>
          </div>

          {showTagPreview && (
            <div className="mt-5 flex justify-center rounded-2xl border border-hairline bg-paper p-6">
              <PrintableFavorTag
                nomesNoivos={config.nomes_noivos}
                shape={tagShape}
                designStyle={designStyle}
              />
            </div>
          )}
        </div>

        {/* Lista de cartões gerados + Seleção & Exclusão em Massa */}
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
            <div className="flex flex-wrap items-center justify-between gap-3">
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

              {/* Ações de Seleção e Exclusão em Massa */}
              {cartoes.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleSelectAllVisible}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-hairline bg-paper px-3 py-1.5 text-xs font-medium text-ink transition hover:border-olive/50"
                  >
                    {allVisibleSelected ? (
                      <CheckSquare className="h-3.5 w-3.5 text-olive" />
                    ) : (
                      <Square className="h-3.5 w-3.5 text-warmgray" />
                    )}
                    {allVisibleSelected ? 'Desmarcar Todos' : 'Selecionar Todos'}
                  </button>

                  {selectedCardIds.size > 0 && (
                    <button
                      type="button"
                      onClick={() => setBulkDeleteConfirm('selected')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Excluir Selecionados ({selectedCardIds.size})
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setBulkDeleteConfirm('all')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50/70 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Limpar Todos os Cartões
                  </button>
                </div>
              )}
            </div>
          </div>

          {filteredCards.length === 0 ? (
            <p className="py-10 text-center text-sm text-warmgray">
              {cartoes.length === 0
                ? 'Nenhum cartão gerado ainda. Importe da aba Convidados ou gere um lote acima!'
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
                const cardIdStr = String(cartao.id);
                const isSelected = selectedCardIds.has(cardIdStr);
                const isEditingGuest = editingGuestCardId === cartao.id;
                const isPngBusy = pngBusyId === cardIdStr;
                const badge = statusBadge(status);

                return (
                  <div
                    key={cardIdStr}
                    className={`flex flex-col justify-between rounded-2xl border p-4 transition ${
                      isSelected
                        ? 'border-olive bg-olive-soft/35'
                        : 'border-hairline bg-paper/45 hover:border-olive/35'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 flex-1 items-start gap-2.5">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleCardSelection(cardIdStr)}
                            aria-label={`Selecionar Agente Nº ${cartao.numero_agente}`}
                            className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-olive"
                          />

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
                        </div>

                        <button
                          type="button"
                          title="Excluir cartão"
                          onClick={() => handleDeleteSingleCard(cartao)}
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
                        href={buildEventUrl(eventoSlug, `/m/${cartao.codigo}`)}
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

        {/* Modal de confirmação de exclusão em massa */}
        {bulkDeleteConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-4 backdrop-blur-[2px]">
            <div className="w-full max-w-sm rounded-3xl border border-hairline bg-card p-6 text-center shadow-editorial-lg">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <h3 className="font-editorial text-2xl font-medium italic text-ink">
                {bulkDeleteConfirm === 'all'
                  ? 'Limpar todos os cartões?'
                  : `Excluir ${selectedCardIds.size} cartões?`}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-warmgray">
                {bulkDeleteConfirm === 'all'
                  ? `Todos os ${cartoes.length} cartões e suas fotos enviadas vinculadas serão removidos permanentemente.`
                  : 'Os cartões selecionados e seus envios vinculados serão excluídos permanentemente. Os convidados continuarão cadastrados na aba Convidados.'}
              </p>

              <div className="mt-5 flex gap-2.5">
                <button
                  type="button"
                  disabled={deletingBulk}
                  onClick={() => setBulkDeleteConfirm(null)}
                  className="flex-1 rounded-xl border border-hairline py-2.5 text-xs font-medium text-ink"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={deletingBulk}
                  onClick={() => {
                    const ids =
                      bulkDeleteConfirm === 'all'
                        ? cartoes.map((c) => c.id)
                        : Array.from(selectedCardIds);
                    deleteCardsBatch(ids);
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-red-600 py-2.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {deletingBulk ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )}
                  Confirmar Exclusão
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal para trocar missões (3 a 6) */}
        {editingMissionsCard && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-[2px]">
            <div className="flex max-h-[85dvh] w-full max-w-lg flex-col rounded-3xl border border-hairline bg-card p-6 shadow-editorial-lg">
              <div className="flex items-start justify-between">
                <div>
                  <p className="micro-label">
                    AGENTE Nº {editingMissionsCard.cartao.numero_agente} ·{' '}
                    {editingMissionsCard.cartao.codigo}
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

      {/* Container exclusivo para impressão A4 */}
      <div className="print-only-container">
        {printMode === 'cards' &&
          a4Pages.map((pageCards, pageIdx) => (
            <div key={pageIdx} className="print-a4-sheet">
              {pageCards.map((item) => (
                <div key={String(item.cartao.id)} className="print-card-cell">
                  <PrintableWeddingCard
                    cartao={item.cartao}
                    missoes={item.missoes}
                    nomesNoivos={config.nomes_noivos}
                    dataCasamento={config.data_casamento}
                    eventoSlug={eventoSlug}
                    designStyle={designStyle}
                    compact
                  />
                </div>
              ))}
            </div>
          ))}

        {printMode === 'displays' &&
          displayPages.map((pair, pageIdx) => (
            <div key={pageIdx} className="print-a5-display-sheet">
              {pair.map((copyIdx) => (
                <div key={copyIdx} className="print-a5-cell">
                  <PrintableTableDisplay
                    targetRoute={displayRoute}
                    nomesNoivos={config.nomes_noivos}
                    dataCasamento={config.data_casamento}
                    eventoSlug={eventoSlug}
                    designStyle={designStyle}
                    compact
                  />
                </div>
              ))}
            </div>
          ))}

        {printMode === 'tags' &&
          tagPages.map((group, pageIdx) => (
            <div key={pageIdx} className="print-a4-tags-sheet">
              {group.map((copyIdx) => (
                <div key={copyIdx} className="print-tag-cell">
                  <PrintableFavorTag
                    nomesNoivos={config.nomes_noivos}
                    eventoSlug={eventoSlug}
                    shape={tagShape}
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
