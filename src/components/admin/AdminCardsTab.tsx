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
  X,
} from 'lucide-react';
import type {
  CardDesignStyle,
  Cartao,
  CartaoMissao,
  ConfiguracaoCasamento,
  Missao,
} from '../../types/database';
import {
  CARD_DESIGN_STYLES,
  distributeBalancedMissions,
  downloadAllCardsPngZip,
  downloadSingleCardPng,
  generateUniqueShortCode,
  type PrintableCardData,
} from '../../lib/cardGenerator';
import { MISSOES_PRONTAS_CASAMENTO } from '../../data/presetMissions';
import { supabase } from '../../lib/supabase';
import { PrintableWeddingCard } from '../PrintableWeddingCard';

interface AdminCardsTabProps {
  config: ConfiguracaoCasamento;
  cartoes: Cartao[];
  cartaoMissoes: CartaoMissao[];
  missoes: Missao[];
  designStyle: CardDesignStyle;
  onChangeDesignStyle: (style: CardDesignStyle) => void;
  onRefresh: () => Promise<void>;
}

export function AdminCardsTab({
  config,
  cartoes,
  cartaoMissoes,
  missoes,
  designStyle,
  onChangeDesignStyle,
  onRefresh,
}: AdminCardsTabProps) {
  const [batchQuantity, setBatchQuantity] = useState(40);
  const [generating, setGenerating] = useState(false);
  const [search, setSearch] = useState('');
  const [showPrintPreview, setShowPrintPreview] = useState(false);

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

  const activeMissions = useMemo(
    () => missoes.filter((m) => m.ativa),
    [missoes]
  );

  const missionMap = useMemo(() => {
    const map = new Map<string, Missao>();
    for (const m of missoes) map.set(String(m.id), m);
    return map;
  }, [missoes]);

  const printableCards: PrintableCardData[] = useMemo(() => {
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
        return { cartao, missoes: cardMissions };
      });
  }, [cartoes, cartaoMissoes, missionMap]);

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return printableCards;
    return printableCards.filter(
      ({ cartao }) =>
        cartao.codigo.toLowerCase().includes(q) ||
        String(cartao.numero_agente).includes(q) ||
        (cartao.nome_convidado || '').toLowerCase().includes(q)
    );
  }, [printableCards, search]);

  // Agrupamento em páginas A4 de 4 cartões por folha
  const a4Pages = useMemo(() => {
    const pages: PrintableCardData[][] = [];
    for (let i = 0; i < printableCards.length; i += 4) {
      pages.push(printableCards.slice(i, i + 4));
    }
    return pages;
  }, [printableCards]);

  async function ensurePresetMissionsIfNeeded(): Promise<Missao[]> {
    if (activeMissions.length >= 5) return activeMissions;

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

  async function handleGenerateBatch() {
    const qty = Math.min(250, Math.max(1, Number(batchQuantity) || 1));
    setGenerating(true);
    setStatusMsg('');

    try {
      let pool = activeMissions;
      if (pool.length < 5) {
        pool = await ensurePresetMissionsIfNeeded();
      }
      if (pool.length < 5) {
        throw new Error(
          'São necessárias pelo menos 5 missões ativas para gerar os cartões.'
        );
      }

      const existingCodes = new Set(cartoes.map((c) => c.codigo.toUpperCase()));
      const maxAgent = cartoes.reduce(
        (max, c) => (c.numero_agente > max ? c.numero_agente : max),
        0
      );

      const newCardsPayload = Array.from({ length: qty }, (_, idx) => ({
        codigo: generateUniqueShortCode(existingCodes),
        numero_agente: maxAgent + idx + 1,
        nome_convidado: null,
      }));

      const { data: insertedCards, error: insertCardsErr } = await supabase
        .from('cartoes')
        .insert(newCardsPayload)
        .select('*');

      if (insertCardsErr || !insertedCards) {
        throw new Error(insertCardsErr?.message || 'Erro ao criar cartões.');
      }

      const orderedInserted = [...(insertedCards as Cartao[])].sort(
        (a, b) => a.numero_agente - b.numero_agente
      );

      const distributed = distributeBalancedMissions(pool, orderedInserted.length, 5);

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
        `${orderedInserted.length} cartões gerados (Agente Nº ${maxAgent + 1} até Nº ${
          maxAgent + orderedInserted.length
        }) com missões sorteadas!`
      );
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : 'Erro ao gerar lote de cartões.'
      );
    } finally {
      setGenerating(false);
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
      if (prev.length >= 5) {
        return [...prev.slice(1), idStr];
      }
      return [...prev, idStr];
    });
  }

  async function handleSaveCardMissions() {
    if (!editingMissionsCard) return;
    if (selectedMissionIds.length !== 5) {
      setStatusMsg('Selecione exatamente 5 missões para este cartão.');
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
        `Missões do Agente Nº ${editingMissionsCard.cartao.numero_agente} atualizadas!`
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
    if (printableCards.length === 0 || zipProgress) return;
    setZipProgress({ done: 0, total: printableCards.length });
    try {
      await downloadAllCardsPngZip(
        printableCards,
        config.nomes_noivos,
        config.data_casamento,
        designStyle,
        (done, total) => setZipProgress({ done, total })
      );
    } finally {
      setZipProgress(null);
    }
  }

  return (
    <>
      <div className="no-print space-y-6">
        {/* Gerador em lote + Estilo de Papelaria */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial lg:col-span-2">
            <p className="micro-label">GERADOR EM LOTE</p>
            <h2 className="font-editorial mt-1 text-2xl font-medium italic text-ink">
              Gerar Cartões com QR Code
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-warmgray">
              Cada cartão recebe um número de agente, código único e 5 missões
              sorteadas de forma equilibrada entre todas as missões ativas.
            </p>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
              <div>
                <label className="micro-label block">Quantidade de cartões</label>
                <input
                  type="number"
                  min={1}
                  max={250}
                  value={batchQuantity}
                  onChange={(e) => setBatchQuantity(Number(e.target.value))}
                  className="mt-1.5 w-32 rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm font-semibold text-ink focus:border-olive focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="button"
                disabled={generating}
                onClick={handleGenerateBatch}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-olive px-5 py-3 text-xs font-semibold uppercase tracking-[0.15em] text-white transition hover:bg-olive-hover disabled:opacity-60"
              >
                {generating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Gerar Lote de Cartões
              </button>
            </div>

            {activeMissions.length < 5 && (
              <p className="mt-3 flex items-center gap-1.5 text-xs text-olive">
                <Sparkles className="h-3.5 w-3.5" />
                Menos de 5 missões ativas: ao gerar, as 40 missões prontas serão
                carregadas automaticamente.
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
        <div className="flex flex-col justify-between gap-3 rounded-3xl border border-hairline bg-card p-5 shadow-editorial sm:flex-row sm:items-center">
          <div>
            <p className="micro-label">IMPRESSÃO A4 & CRICUT DESIGN SPACE</p>
            <p className="mt-1 text-sm text-ink">
              <strong>{printableCards.length}</strong> cartões prontos (
              {a4Pages.length} {a4Pages.length === 1 ? 'folha A4' : 'folhas A4'} com 4
              cartões por folha e guias pontilhadas)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={printableCards.length === 0}
              onClick={() => setShowPrintPreview((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-hairline bg-paper/70 px-3.5 py-2.5 text-xs font-semibold text-ink transition hover:border-olive/50 disabled:opacity-50"
            >
              <Eye className="h-4 w-4 text-olive" />
              {showPrintPreview ? 'Ocultar Prévia A4' : 'Prévia Folha A4'}
            </button>

            <button
              type="button"
              disabled={printableCards.length === 0 || Boolean(zipProgress)}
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
              disabled={printableCards.length === 0}
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-olive px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-olive-hover disabled:opacity-50"
            >
              <Printer className="h-4 w-4" />
              Imprimir Folhas A4
            </button>
          </div>
        </div>

        {/* Prévia visual em tela da folha A4 (opcional) */}
        {showPrintPreview && printableCards.length > 0 && (
          <div className="space-y-6 rounded-3xl border border-hairline bg-paper p-6">
            <div className="flex items-center justify-between">
              <p className="micro-label">
                PRÉVIA DE IMPRESSÃO A4 (4 CARTÕES POR FOLHA COM LINHA DE CORTE)
              </p>
              <button
                type="button"
                onClick={() => window.print()}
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

        {/* Lista de cartões gerados */}
        <div className="rounded-3xl border border-hairline bg-card p-5 shadow-editorial">
          <div className="flex flex-col gap-3 border-b border-hairline pb-4 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="font-editorial text-2xl font-medium italic text-ink">
              Cartões Gerados ({cartoes.length})
            </h3>

            <div className="relative sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-warmgray" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar agente, código ou nome..."
                className="w-full rounded-xl border border-hairline bg-paper/60 py-2 pl-9 pr-3 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {filteredCards.length === 0 ? (
            <p className="py-10 text-center text-sm text-warmgray">
              Nenhum cartão gerado ainda. Use o gerador acima para criar os cartões
              dos convidados!
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredCards.map((item) => {
                const { cartao, missoes: cardMissions } = item;
                const isEditingGuest = editingGuestCardId === cartao.id;
                const isPngBusy = pngBusyId === String(cartao.id);

                return (
                  <div
                    key={String(cartao.id)}
                    className="flex flex-col justify-between rounded-2xl border border-hairline bg-paper/45 p-4 transition hover:border-olive/35"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="micro-label">
                            AGENTE Nº {cartao.numero_agente}
                          </span>
                          <div className="mt-0.5 flex items-center gap-2">
                            <span className="rounded-md bg-white px-2 py-0.5 font-mono text-xs font-semibold tracking-wider text-ink border border-hairline">
                              {cartao.codigo}
                            </span>
                            {isEditingGuest ? (
                              <div className="flex items-center gap-1">
                                <input
                                  type="text"
                                  value={guestNameInput}
                                  onChange={(e) => setGuestNameInput(e.target.value)}
                                  placeholder="Nome do convidado"
                                  className="w-36 rounded-lg border border-olive bg-white px-2 py-1 text-xs text-ink focus:outline-none"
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
                                className="inline-flex items-center gap-1 text-xs font-medium text-warmgray hover:text-olive"
                              >
                                {cartao.nome_convidado || 'Convidado sem nome'}
                                <Pencil className="h-3 w-3" />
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
                        Trocar missões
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

        {/* Modal para trocar as 5 missões de um cartão */}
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
                    Selecionar 5 missões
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
                Selecionadas: <strong>{selectedMissionIds.length} / 5</strong>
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
                  disabled={selectedMissionIds.length !== 5 || generating}
                  onClick={handleSaveCardMissions}
                  className="rounded-xl bg-olive px-5 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-white disabled:opacity-50"
                >
                  Salvar 5 Missões
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Container exclusivo para impressão A4 (4 cartões por folha com linhas pontilhadas) */}
      <div className="print-only-container">
        {a4Pages.map((pageCards, pageIdx) => (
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
        ))}
      </div>
    </>
  );
}
