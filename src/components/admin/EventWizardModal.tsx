import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  KeyRound,
  Layers,
  Loader2,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import type { Assistente, Evento, ModulosAtivos } from '../../types/database';
import {
  DEFAULT_MODULOS_ATIVOS,
  EVENT_MODULE_DEFINITIONS,
  generateRandomUniquePin,
  normalizeEvento,
  normalizeModulosAtivos,
  slugifyEventName,
} from '../../lib/eventoScope';
import { supabase } from '../../lib/supabase';

interface EventWizardModalProps {
  isOpen: boolean;
  editingEvento: Evento | null;
  existingEventos: Evento[];
  assistentes: Assistente[];
  pinAssessoria: string;
  onClose: () => void;
  onSaved: (saved: Evento) => Promise<void> | void;
}

const TIPO_EVENTO_OPTIONS = [
  'Casamento',
  '15 Anos',
  'Bodas',
  'Aniversário',
  'Corporativo',
  'Formatura',
];

const STATUS_OPTIONS = ['Em planejamento', 'Confirmado', 'Realizado'];

function toLocalDatetimeInput(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function toIsoOrNull(localVal: string): string | null {
  const clean = localVal.trim();
  if (!clean) return null;
  const d = new Date(clean);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function EventWizardModal({
  isOpen,
  editingEvento,
  existingEventos,
  assistentes,
  pinAssessoria,
  onClose,
  onSaved,
}: EventWizardModalProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [nomesNoivos, setNomesNoivos] = useState(
    editingEvento?.nomes_noivos || ''
  );
  const [slug, setSlug] = useState(editingEvento?.slug || '');
  const [slugTouched, setSlugTouched] = useState(Boolean(editingEvento));
  const [tipoEvento, setTipoEvento] = useState(
    editingEvento?.tipo_evento || 'Casamento'
  );
  const [dataEvento, setDataEvento] = useState(editingEvento?.data_evento || '');
  const [localEvento, setLocalEvento] = useState(
    editingEvento?.local_evento || ''
  );
  const [qtdConvidados, setQtdConvidados] = useState(
    editingEvento?.qtd_convidados || 120
  );
  const [status, setStatus] = useState(
    editingEvento?.status || 'Em planejamento'
  );

  // PINs & Segurança
  const usedPinsSet = useMemo(() => {
    const set = new Set<string>();
    if (pinAssessoria.trim()) set.add(pinAssessoria.trim());
    for (const a of assistentes) {
      if (a.pin?.trim()) set.add(a.pin.trim());
    }
    for (const ev of existingEventos) {
      if (editingEvento && ev.id === editingEvento.id) continue;
      if (ev.pin_noivos?.trim()) set.add(ev.pin_noivos.trim());
    }
    return set;
  }, [assistentes, existingEventos, editingEvento, pinAssessoria]);

  const [pinNoivos, setPinNoivos] = useState(() =>
    editingEvento?.pin_noivos || generateRandomUniquePin(new Set(usedPinsSet), 4)
  );
  const [pinRecepcao, setPinRecepcao] = useState(
    editingEvento?.pin_recepcao || '2222'
  );
  const [pinDj, setPinDj] = useState(editingEvento?.pin_dj || '3333');

  // Validade & Álbum
  const [ativoInicio, setAtivoInicio] = useState(() =>
    toLocalDatetimeInput(editingEvento?.ativo_inicio)
  );
  const [ativoFim, setAtivoFim] = useState(() =>
    toLocalDatetimeInput(editingEvento?.ativo_fim)
  );
  const [albumVitalicio, setAlbumVitalicio] = useState(
    editingEvento ? editingEvento.album_vitalicio : true
  );
  const [albumExpiraEm, setAlbumExpiraEm] = useState(() =>
    toLocalDatetimeInput(editingEvento?.album_expira_em)
  );

  // Módulos Ativos
  const [modulosAtivos, setModulosAtivos] = useState<ModulosAtivos>(() =>
    editingEvento
      ? normalizeModulosAtivos(editingEvento.modulos_ativos)
      : { ...DEFAULT_MODULOS_ATIVOS }
  );

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const pinConflictReason = (() => {
    const clean = pinNoivos.trim();
    if (!clean) return 'Informe o PIN exclusivo dos noivos.';
    if (clean === pinAssessoria.trim()) {
      return `O PIN "${clean}" já é o PIN Master da Assessoria.`;
    }
    const matchingAss = assistentes.find((a) => a.pin?.trim() === clean);
    if (matchingAss) {
      return `O PIN "${clean}" já está em uso pelo assistente "${matchingAss.nome}".`;
    }
    const matchingEv = existingEventos.find(
      (ev) =>
        (!editingEvento || ev.id !== editingEvento.id) &&
        ev.pin_noivos?.trim() === clean
    );
    if (matchingEv) {
      return `O PIN "${clean}" já está em uso pelo evento "${matchingEv.nomes_noivos}".`;
    }
    return '';
  })();

  const slugConflict = existingEventos.some(
    (ev) =>
      (!editingEvento || ev.id !== editingEvento.id) &&
      ev.slug.toLowerCase() === slug.trim().toLowerCase()
  );

  function handleNamesChange(val: string) {
    setNomesNoivos(val);
    if (!slugTouched) {
      setSlug(slugifyEventName(val));
    }
  }

  function handleGenerateUniquePin() {
    const generated = generateRandomUniquePin(new Set(usedPinsSet), 4);
    setPinNoivos(generated);
    setErrorMsg('');
  }

  function toggleModule(key: keyof ModulosAtivos) {
    setModulosAtivos((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function handleNextStep() {
    if (!nomesNoivos.trim()) {
      setErrorMsg('Informe os nomes dos noivos ou título do evento.');
      return;
    }
    if (!slug.trim()) {
      setErrorMsg('Informe o identificador de link (slug) do evento.');
      return;
    }
    if (slugConflict) {
      setErrorMsg(`O link "/e/${slug.trim()}" já pertence a outro evento.`);
      return;
    }
    if (pinConflictReason) {
      setErrorMsg(pinConflictReason);
      return;
    }
    setErrorMsg('');
    setStep(2);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (pinConflictReason) {
      setStep(1);
      setErrorMsg(pinConflictReason);
      return;
    }
    if (slugConflict) {
      setStep(1);
      setErrorMsg('Escolha outro link (slug) exclusivo para este evento.');
      return;
    }

    setSaving(true);
    setErrorMsg('');

    try {
      const payload = {
        nomes_noivos: nomesNoivos.trim(),
        slug: slugifyEventName(slug.trim()),
        tipo_evento: tipoEvento,
        data_evento: dataEvento.trim(),
        local_evento: localEvento.trim(),
        qtd_convidados: Number(qtdConvidados) || 0,
        status,
        pin_noivos: pinNoivos.trim(),
        pin_recepcao: pinRecepcao.trim() || '2222',
        pin_dj: pinDj.trim() || '3333',
        modulos_ativos: modulosAtivos,
        ativo_inicio: toIsoOrNull(ativoInicio),
        ativo_fim: toIsoOrNull(ativoFim),
        album_vitalicio: albumVitalicio,
        album_expira_em: albumVitalicio ? null : toIsoOrNull(albumExpiraEm),
      };

      let savedRow: Record<string, unknown> | null = null;
      if (editingEvento) {
        const { data, error } = await supabase
          .from('eventos')
          .update(payload)
          .eq('id', editingEvento.id)
          .select()
          .single();
        if (error) throw new Error(error.message);
        savedRow = data as Record<string, unknown>;
      } else {
        const { data, error } = await supabase
          .from('eventos')
          .insert(payload)
          .select()
          .single();
        if (error) throw new Error(error.message);
        savedRow = data as Record<string, unknown>;
      }

      if (!savedRow) throw new Error('Evento não retornou dados ao salvar.');
      await onSaved(normalizeEvento(savedRow));
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Não foi possível salvar o evento.'
      );
    } finally {
      setSaving(false);
    }
  }

  const activeCount = Object.values(modulosAtivos).filter(Boolean).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-hairline bg-card shadow-editorial-lg sm:rounded-3xl">
        {/* Cabeçalho do Wizard */}
        <div className="flex items-center justify-between border-b border-hairline bg-paper/70 px-6 py-4">
          <div>
            <p className="micro-label">
              {editingEvento ? 'CONFIGURAR EVENTO' : 'WIZARD DE NOVO CLIENTE'} · PASSO{' '}
              {step} DE 2
            </p>
            <h2 className="font-editorial mt-0.5 text-2xl font-medium italic text-ink">
              {step === 1
                ? editingEvento
                  ? `Editar: ${editingEvento.nomes_noivos}`
                  : 'Dados do Casal, PINs & Validade'
                : 'Escolha dos Módulos Ativos'}
            </h2>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-full p-2 text-warmgray hover:bg-white hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Barra de passos */}
        <div className="grid grid-cols-2 border-b border-hairline bg-white text-xs font-semibold">
          <button
            type="button"
            onClick={() => setStep(1)}
            className={`flex items-center justify-center gap-2 py-2.5 transition ${
              step === 1
                ? 'border-b-2 border-olive bg-olive-soft/45 text-olive'
                : 'text-warmgray hover:text-ink'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
            1. Dados, PINs &amp; Validade
          </button>
          <button
            type="button"
            onClick={() => {
              if (!pinConflictReason && !slugConflict && nomesNoivos.trim() && slug.trim()) {
                setStep(2);
              }
            }}
            className={`flex items-center justify-center gap-2 py-2.5 transition ${
              step === 2
                ? 'border-b-2 border-olive bg-olive-soft/45 text-olive'
                : 'text-warmgray hover:text-ink'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            2. Módulos ({activeCount}/9)
          </button>
        </div>

        {/* Corpo com scroll */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5">
          {step === 1 ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="micro-label block">Nomes dos Noivos / Cliente *</label>
                  <input
                    type="text"
                    required
                    value={nomesNoivos}
                    onChange={(e) => handleNamesChange(e.target.value)}
                    placeholder="Ex.: Mariana & Henrique"
                    className="mt-1 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="micro-label block">Link Exclusivo (/e/slug) *</label>
                  <div className="mt-1 flex items-center overflow-hidden rounded-xl border border-hairline bg-paper/60 focus-within:border-olive focus-within:bg-white">
                    <span className="border-r border-hairline bg-paper px-2.5 py-2.5 text-xs text-warmgray">
                      /e/
                    </span>
                    <input
                      type="text"
                      required
                      value={slug}
                      onChange={(e) => {
                        setSlugTouched(true);
                        setSlug(slugifyEventName(e.target.value));
                      }}
                      placeholder="mariana-e-henrique"
                      className="w-full bg-transparent px-3 py-2.5 text-sm text-ink focus:outline-none"
                    />
                  </div>
                  {slugConflict && (
                    <p className="mt-1 text-[11px] font-medium text-red-700">
                      Este slug já existe em outro evento.
                    </p>
                  )}
                </div>

                <div>
                  <label className="micro-label block">Tipo de Evento</label>
                  <select
                    value={tipoEvento}
                    onChange={(e) => setTipoEvento(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
                  >
                    {TIPO_EVENTO_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="micro-label block">Data do Evento</label>
                  <input
                    type="text"
                    value={dataEvento}
                    onChange={(e) => setDataEvento(e.target.value)}
                    placeholder="Ex.: 14 de Novembro de 2026"
                    className="mt-1 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="micro-label block">Local / Endereço</label>
                  <input
                    type="text"
                    value={localEvento}
                    onChange={(e) => setLocalEvento(e.target.value)}
                    placeholder="Ex.: Fazenda Villa Riso, Rio"
                    className="mt-1 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="micro-label block">Convidados Est.</label>
                    <input
                      type="number"
                      min={0}
                      value={qtdConvidados}
                      onChange={(e) => setQtdConvidados(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-hairline bg-paper/60 px-3 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="micro-label block">Status</label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-hairline bg-paper/60 px-2.5 py-2.5 text-xs text-ink focus:border-olive focus:bg-white focus:outline-none"
                    >
                      {STATUS_OPTIONS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* PINs Isolados + Validação de PIN Único */}
              <div className="rounded-2xl border border-hairline bg-paper/55 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="micro-label flex items-center gap-1.5">
                    <KeyRound className="h-3.5 w-3.5 text-olive" />
                    PINS DE ACESSO DO EVENTO
                  </p>
                  <button
                    type="button"
                    onClick={handleGenerateUniquePin}
                    className="inline-flex items-center gap-1 rounded-full bg-olive-soft px-3 py-1 text-[11px] font-semibold text-olive transition hover:bg-olive hover:text-white"
                  >
                    <Wand2 className="h-3 w-3" />
                    Gerar PIN único automático
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="micro-label block">PIN dos Noivos *</label>
                    <input
                      type="text"
                      required
                      maxLength={8}
                      value={pinNoivos}
                      onChange={(e) => setPinNoivos(e.target.value)}
                      className={`mt-1 w-full rounded-xl border bg-white px-3 py-2 text-center font-mono text-sm font-bold tracking-widest focus:outline-none ${
                        pinConflictReason ? 'border-red-400 text-red-700' : 'border-hairline text-ink focus:border-olive'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="micro-label block">PIN Recepção</label>
                    <input
                      type="text"
                      maxLength={8}
                      value={pinRecepcao}
                      onChange={(e) => setPinRecepcao(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-hairline bg-white px-3 py-2 text-center font-mono text-sm font-semibold tracking-widest text-ink focus:border-olive focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="micro-label block">PIN do DJ</label>
                    <input
                      type="text"
                      maxLength={8}
                      value={pinDj}
                      onChange={(e) => setPinDj(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-hairline bg-white px-3 py-2 text-center font-mono text-sm font-semibold tracking-widest text-ink focus:border-olive focus:outline-none"
                    />
                  </div>
                </div>

                {pinConflictReason && (
                  <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
                    <span>{pinConflictReason}</span>
                  </div>
                )}
              </div>

              {/* Agendamento de Validade & Álbum */}
              <div className="rounded-2xl border border-hairline bg-paper/55 p-4">
                <p className="micro-label flex items-center gap-1.5">
                  <CalendarClock className="h-3.5 w-3.5 text-olive" />
                  AGENDAMENTO DE VALIDADE DO PORTAL &amp; ÁLBUM
                </p>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="micro-label block">Abertura das Interações</label>
                    <input
                      type="datetime-local"
                      value={ativoInicio}
                      onChange={(e) => setAtivoInicio(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-hairline bg-white px-3 py-2 text-xs text-ink focus:border-olive focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="micro-label block">Encerramento das Interações</label>
                    <input
                      type="datetime-local"
                      value={ativoFim}
                      onChange={(e) => setAtivoFim(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-hairline bg-white px-3 py-2 text-xs text-ink focus:border-olive focus:outline-none"
                    />
                  </div>
                </div>

                <div className="mt-3 flex flex-col gap-3 rounded-xl border border-hairline bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
                  <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-ink">
                    <input
                      type="checkbox"
                      checked={albumVitalicio}
                      onChange={(e) => setAlbumVitalicio(e.target.checked)}
                      className="h-4 w-4 rounded accent-[#B86B77]"
                    />
                    <span>Álbum vitalício (disponível para sempre após o evento)</span>
                  </label>

                  {!albumVitalicio && (
                    <div className="sm:w-52">
                      <label className="micro-label block">Álbum expira em</label>
                      <input
                        type="datetime-local"
                        value={albumExpiraEm}
                        onChange={(e) => setAlbumExpiraEm(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-hairline bg-paper/50 px-2.5 py-1.5 text-xs text-ink"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                <p className="text-xs text-warmgray">
                  Selecione o que ficará visível para os convidados e para os noivos:
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModulosAtivos({ ...DEFAULT_MODULOS_ATIVOS })}
                    className="text-xs font-semibold text-olive hover:underline"
                  >
                    Marcar todos
                  </button>
                  <span className="text-hairline">|</span>
                  <button
                    type="button"
                    onClick={() =>
                      setModulosAtivos({
                        missoes_album: false,
                        convidados_mesas: false,
                        cardapio: false,
                        guia_cronograma: false,
                        gravata_pix: false,
                        dj: false,
                        quiz_cofre: false,
                        equipe_dia: false,
                        financeiro_contrato: false,
                      })
                    }
                    className="text-xs text-warmgray hover:text-ink"
                  >
                    Desmarcar
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {EVENT_MODULE_DEFINITIONS.map((mod) => {
                  const enabled = modulosAtivos[mod.key];
                  return (
                    <label
                      key={mod.key}
                      className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border p-3.5 transition ${
                        enabled
                          ? 'border-olive/45 bg-olive-soft/45'
                          : 'border-hairline bg-paper/45 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Sparkles
                          className={`h-4 w-4 shrink-0 ${
                            enabled ? 'text-olive' : 'text-warmgray/60'
                          }`}
                        />
                        <span className="text-sm font-medium text-ink">
                          {mod.question}
                        </span>
                      </div>

                      <input
                        type="checkbox"
                        checked={enabled}
                        onChange={() => toggleModule(mod.key)}
                        className="h-4 w-4 shrink-0 accent-[#B86B77]"
                      />
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {errorMsg}
            </div>
          )}

          {/* Rodapé do Modal */}
          <div className="mt-6 flex items-center justify-between gap-3 border-t border-hairline pt-4">
            {step === 1 ? (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-hairline px-4 py-2.5 text-xs font-semibold text-warmgray hover:text-ink"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleNextStep}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-olive px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-olive-hover"
                >
                  Próximo: Módulos
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1 rounded-xl border border-hairline px-4 py-2.5 text-xs font-semibold text-warmgray hover:text-ink"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Voltar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-olive px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-olive-hover disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                  {editingEvento ? 'Salvar Alterações' : 'Criar Evento do Cliente'}
                </button>
              </>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
