import { useState, type FormEvent } from 'react';
import { saveAs } from 'file-saver';
import {
  Calendar,
  CalendarPlus,
  Check,
  Clock,
  Download,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ConfiguracaoCasamento,
  ContatoUtil,
  CronogramaItem,
} from '../../types/database';
import { supabase } from '../../lib/supabase';

interface AdminGuideTabProps {
  eventoId: string;
  config: ConfiguracaoCasamento;
  cronograma: CronogramaItem[];
  onConfigSaved: (updated: ConfiguracaoCasamento) => void;
  onRefresh: () => Promise<void>;
}

const PRESET_SCHEDULE = [
  { horario: '16:30', titulo: 'Recepção dos Convidados', descricao: 'Boas-vindas com música ambiente e água aromatizada.', ordem: 1 },
  { horario: '17:00', titulo: 'Cerimônia Religiosa & Votos', descricao: 'O grande momento do "Sim" de Vitória & Luis.', ordem: 2 },
  { horario: '18:00', titulo: 'Coquetel & Fotos Oficiais', descricao: 'Entradas, drinks autorais e início do jogo Missão Casamento!', ordem: 3 },
  { horario: '19:30', titulo: 'Entrada dos Noivos & Jantar', descricao: 'Abertura do salão principal e serviço de jantar.', ordem: 4 },
  { horario: '21:00', titulo: 'Corte do Bolo & Valsa', descricao: 'Brinde oficial, corte do bolo e primeira dança.', ordem: 5 },
  { horario: '21:30', titulo: 'Pista Liberada & Operação Gravata', descricao: 'DJ, entrega do buquê e diversão até de madrugada.', ordem: 6 },
];

function parseEventBaseDate(raw: string): { y: number; m: number; d: number } {
  const s = (raw || '').trim();
  const iso = s.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return { y: Number(iso[1]), m: Number(iso[2]), d: Number(iso[3]) };

  const br = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (br) return { y: Number(br[3]), m: Number(br[2]), d: Number(br[1]) };

  const months: Record<string, number> = {
    janeiro: 1, fevereiro: 2, marco: 3, março: 3, abril: 4, maio: 5, junho: 6,
    julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12,
  };
  const pt = s.toLowerCase().match(/(\d{1,2})\s+de\s+([a-zç]+)\s+de\s+(\d{4})/);
  if (pt && months[pt[2]]) {
    return { y: Number(pt[3]), m: months[pt[2]], d: Number(pt[1]) };
  }

  const yearOnly = s.match(/(20\d{2})/);
  if (yearOnly) return { y: Number(yearOnly[1]), m: 11, d: 14 };

  const now = new Date();
  return { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() };
}

function buildCalendarTimestamps(
  baseDate: { y: number; m: number; d: number },
  horarioRaw: string
): { start: string; end: string } {
  const match = (horarioRaw || '').trim().match(/^(\d{1,2})[:hH](\d{2})$/);
  const hh = match ? Math.min(23, Number(match[1])) : 18;
  const mm = match ? Math.min(59, Number(match[2])) : 0;

  const startDt = new Date(baseDate.y, baseDate.m - 1, baseDate.d, hh, mm, 0);
  const endDt = new Date(startDt.getTime() + 60 * 60 * 1000);
  const fmt = (d: Date) =>
    `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(
      d.getDate()
    ).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}${String(
      d.getMinutes()
    ).padStart(2, '0')}00`;

  return { start: fmt(startDt), end: fmt(endDt) };
}

export function AdminGuideTab({
  eventoId,
  config,
  cronograma,
  onConfigSaved,
  onRefresh,
}: AdminGuideTabProps) {
  // Estado do cronograma
  const [editingItem, setEditingItem] = useState<CronogramaItem | null>(null);
  const [horario, setHorario] = useState('17:00');
  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [ordem, setOrdem] = useState(cronograma.length + 1);

  // Estado do guia (local, GPS, dress code, paleta, contatos)
  const [endereco, setEndereco] = useState(config.endereco_evento || '');
  const [linkMaps, setLinkMaps] = useState(config.link_maps || '');
  const [linkWaze, setLinkWaze] = useState(config.link_waze || '');
  const [dressCode, setDressCode] = useState(config.dress_code || 'Esporte Fino');
  const [paleta, setPaleta] = useState<string[]>(
    Array.isArray(config.paleta_cores) && config.paleta_cores.length > 0
      ? config.paleta_cores
      : ['#B86B77', '#E6CCD2', '#8F7A82', '#2D2628']
  );
  const [newColor, setNewColor] = useState('#B86B77');
  const [contatos, setContatos] = useState<ContatoUtil[]>(
    Array.isArray(config.contatos_uteis) ? config.contatos_uteis : []
  );
  const [contactName, setContactName] = useState('');
  const [contactRole, setContactRole] = useState('');
  const [contactPhone, setContactPhone] = useState('');

  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  function resetScheduleForm() {
    setEditingItem(null);
    setHorario('17:00');
    setTitulo('');
    setDescricao('');
    setOrdem(cronograma.length + 1);
  }

  async function handleSaveScheduleItem(e: FormEvent) {
    e.preventDefault();
    if (!titulo.trim() || !horario.trim()) return;

    setBusy(true);
    setStatusMsg('');
    try {
      const payload = {
        horario: horario.trim(),
        titulo: titulo.trim(),
        descricao: descricao.trim(),
        ordem: Number(ordem) || 1,
      };
      if (editingItem) {
        const { error } = await supabase
          .from('cronograma')
          .update(payload)
          .eq('id', editingItem.id);
        if (error) throw new Error(error.message);
        setStatusMsg('Momento do cronograma atualizado!');
      } else {
        const { error } = await supabase
          .from('cronograma')
          .insert({ ...payload, evento_id: eventoId });
        if (error) throw new Error(error.message);
        setStatusMsg('Momento adicionado ao cronograma!');
      }
      resetScheduleForm();
      await onRefresh();
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : 'Erro ao salvar horário.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleLoadPresetSchedule() {
    setBusy(true);
    setStatusMsg('');
    try {
      const existing = new Set(cronograma.map((c) => c.titulo.trim().toLowerCase()));
      const toInsert = PRESET_SCHEDULE.filter(
        (p) => !existing.has(p.titulo.toLowerCase())
      ).map((p) => ({ ...p, evento_id: eventoId }));
      if (toInsert.length === 0) {
        setStatusMsg('O roteiro exemplo já está carregado.');
        return;
      }
      const { error } = await supabase.from('cronograma').insert(toInsert);
      if (error) throw new Error(error.message);
      await onRefresh();
      setStatusMsg(`${toInsert.length} momentos adicionados ao cronograma!`);
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : 'Erro ao carregar roteiro.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteSchedule(item: CronogramaItem) {
    if (!window.confirm(`Excluir "${item.horario} — ${item.titulo}"?`)) return;
    setBusy(true);
    try {
      const { error } = await supabase.from('cronograma').delete().eq('id', item.id);
      if (error) throw new Error(error.message);
      if (editingItem?.id === item.id) resetScheduleForm();
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  function handleAddColor() {
    const clean = newColor.trim();
    if (!clean || paleta.includes(clean)) return;
    setPaleta((prev) => [...prev, clean]);
  }

  function handleAddContact() {
    if (!contactName.trim() || !contactPhone.trim()) return;
    setContatos((prev) => [
      ...prev,
      {
        nome: contactName.trim(),
        funcao: contactRole.trim() || 'Apoio',
        telefone: contactPhone.trim(),
      },
    ]);
    setContactName('');
    setContactRole('');
    setContactPhone('');
  }

  async function handleSaveGuideConfig(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatusMsg('');
    try {
      const payload = {
        endereco_evento: endereco.trim(),
        link_maps: linkMaps.trim(),
        link_waze: linkWaze.trim(),
        dress_code: dressCode.trim(),
        paleta_cores: paleta,
        contatos_uteis: contatos,
      };
      const { data, error } = await supabase
        .from('configuracoes_casamento')
        .update(payload)
        .eq('id', config.id || 1)
        .select()
        .single();
      if (error) throw new Error(error.message);
      onConfigSaved(data as ConfiguracaoCasamento);
      setStatusMsg('Localização, Dress Code e Contatos salvos!');
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : 'Erro ao salvar guia do evento.'
      );
    } finally {
      setBusy(false);
    }
  }

  function getGoogleCalendarUrl(item: CronogramaItem): string {
    const base = parseEventBaseDate(config.data_casamento);
    const { start, end } = buildCalendarTimestamps(base, item.horario);
    const text = `${config.nomes_noivos} — ${item.titulo}`;
    const details = item.descricao || `Cronograma do evento ${config.nomes_noivos}`;
    const location = config.endereco_evento || '';
    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text,
      dates: `${start}/${end}`,
      details,
      location,
    });
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  }

  function handleExportIcs() {
    if (cronograma.length === 0) return;
    const base = parseEventBaseDate(config.data_casamento);
    const events = cronograma
      .map((item) => {
        const { start, end } = buildCalendarTimestamps(base, item.horario);
        const cleanSummary = `${config.nomes_noivos} - ${item.titulo}`.replace(/\n/g, ' ');
        const cleanDesc = (item.descricao || '').replace(/\n/g, '\\n');
        const cleanLoc = (config.endereco_evento || '').replace(/\n/g, ' ');
        return [
          'BEGIN:VEVENT',
          `UID:${item.id}@missao-casamento`,
          `DTSTART:${start}`,
          `DTEND:${end}`,
          `SUMMARY:${cleanSummary}`,
          `DESCRIPTION:${cleanDesc}`,
          `LOCATION:${cleanLoc}`,
          'END:VEVENT',
        ].join('\r\n');
      })
      .join('\r\n');

    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Missao Casamento//PT-BR',
      events,
      'END:VCALENDAR',
    ].join('\r\n');

    saveAs(
      new Blob([ics], { type: 'text/calendar;charset=utf-8' }),
      'cronograma-casamento.ics'
    );
  }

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

      {/* Bloco 1: Cronograma */}
      <div className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <p className="micro-label">CRONOGRAMA AO VIVO (/guia)</p>
            <h2 className="font-editorial mt-1 text-2xl font-medium italic text-ink">
              Horários do Casamento ({cronograma.length})
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {cronograma.length > 0 && (
              <button
                type="button"
                onClick={handleExportIcs}
                className="inline-flex items-center gap-2 rounded-2xl border border-hairline bg-paper px-4 py-2 text-xs font-semibold text-ink transition hover:border-olive/50"
              >
                <Download className="h-4 w-4 text-olive" />
                Exportar Cronograma (.ics)
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={handleLoadPresetSchedule}
              className="inline-flex items-center gap-2 rounded-2xl border border-olive/35 bg-olive-soft px-4 py-2 text-xs font-semibold text-olive transition hover:bg-olive hover:text-white"
            >
              <Sparkles className="h-4 w-4" />
              Carregar roteiro exemplo
            </button>
          </div>
        </div>

        <form onSubmit={handleSaveScheduleItem} className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="sm:col-span-2">
            <label className="micro-label block">Horário</label>
            <input
              type="text"
              required
              value={horario}
              onChange={(e) => setHorario(e.target.value)}
              placeholder="17:00"
              className="mt-1 w-full rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
            />
          </div>

          <div className="sm:col-span-4">
            <label className="micro-label block">Momento</label>
            <input
              type="text"
              required
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Ex.: Cerimônia Religiosa"
              className="mt-1 w-full rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
            />
          </div>

          <div className="sm:col-span-4">
            <label className="micro-label block">Descrição (opcional)</label>
            <input
              type="text"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Detalhes do momento..."
              className="mt-1 w-full rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-end gap-1.5 sm:col-span-2">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-olive px-3 py-2.5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-olive-hover"
            >
              {editingItem ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {editingItem ? 'Salvar' : 'Add'}
            </button>
            {editingItem && (
              <button
                type="button"
                onClick={resetScheduleForm}
                className="rounded-xl border border-hairline p-2.5 text-warmgray"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </form>

        {cronograma.length > 0 && (
          <ul className="mt-5 divide-y divide-hairline border-t border-hairline">
            {cronograma.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div className="flex items-start gap-3">
                  <span className="inline-flex items-center gap-1 rounded-full bg-paper px-2.5 py-1 text-xs font-semibold text-olive">
                    <Clock className="h-3 w-3" />
                    {item.horario}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-ink">{item.titulo}</p>
                    {item.descricao && (
                      <p className="text-xs text-warmgray">{item.descricao}</p>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <a
                    href={getGoogleCalendarUrl(item)}
                    target="_blank"
                    rel="noreferrer"
                    title="Adicionar ao Google Agenda"
                    className="inline-flex items-center gap-1 rounded-xl border border-hairline bg-paper px-2.5 py-1.5 text-[11px] font-medium text-ink transition hover:border-olive/50 hover:text-olive"
                  >
                    <CalendarPlus className="h-3.5 w-3.5 text-olive" />
                    <span className="hidden sm:inline">Google Agenda</span>
                    <Calendar className="h-3 w-3 sm:hidden" />
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingItem(item);
                      setHorario(item.horario);
                      setTitulo(item.titulo);
                      setDescricao(item.descricao || '');
                      setOrdem(item.ordem || 1);
                    }}
                    className="rounded-lg p-1.5 text-warmgray hover:bg-paper hover:text-ink"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSchedule(item)}
                    className="rounded-lg p-1.5 text-warmgray hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Bloco 2: Endereço, GPS, Dress Code, Paleta e Contatos Úteis */}
      <form
        onSubmit={handleSaveGuideConfig}
        className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial"
      >
        <div className="flex items-center justify-between">
          <div>
            <p className="micro-label">LOCALIZAÇÃO, TRAJE &amp; APOIO</p>
            <h2 className="font-editorial mt-1 text-2xl font-medium italic text-ink">
              Informações do Evento
            </h2>
          </div>
          <MapPin className="h-5 w-5 text-olive" />
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="micro-label block">Endereço Completo</label>
            <input
              type="text"
              value={endereco}
              onChange={(e) => setEndereco(e.target.value)}
              placeholder="Ex.: Espaço Villa Jardim, Av. das Flores, 1200 - São Paulo/SP"
              className="mt-1.5 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="micro-label block">Link Google Maps (opcional)</label>
            <input
              type="url"
              value={linkMaps}
              onChange={(e) => setLinkMaps(e.target.value)}
              placeholder="https://maps.app.goo.gl/..."
              className="mt-1.5 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="micro-label block">Link Waze (opcional)</label>
            <input
              type="url"
              value={linkWaze}
              onChange={(e) => setLinkWaze(e.target.value)}
              placeholder="https://waze.com/ul/..."
              className="mt-1.5 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="micro-label block">Dress Code</label>
            <input
              type="text"
              value={dressCode}
              onChange={(e) => setDressCode(e.target.value)}
              placeholder="Ex.: Esporte Fino / Passeio Completo"
              className="mt-1.5 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="micro-label block">Paleta de Cores do Casamento</label>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              {paleta.map((hex, idx) => (
                <button
                  key={`${hex}-${idx}`}
                  type="button"
                  title="Remover cor"
                  onClick={() =>
                    setPaleta((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="group relative h-8 w-8 rounded-full border border-hairline shadow-sm"
                  style={{ backgroundColor: hex }}
                >
                  <span className="absolute -right-1 -top-1 hidden h-4 w-4 items-center justify-center rounded-full bg-ink text-[9px] text-white group-hover:flex">
                    ×
                  </span>
                </button>
              ))}

              <div className="flex items-center gap-1.5 rounded-xl border border-hairline bg-paper px-2 py-1">
                <input
                  type="color"
                  value={newColor}
                  onChange={(e) => setNewColor(e.target.value)}
                  className="h-6 w-6 cursor-pointer border-0 bg-transparent p-0"
                />
                <button
                  type="button"
                  onClick={handleAddColor}
                  className="text-xs font-semibold text-olive"
                >
                  + Cor
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Contatos Úteis */}
        <div className="mt-6 border-t border-hairline pt-5">
          <p className="micro-label">CONTATOS ÚTEIS (CERIMONIALISTA, VALET, ETC.)</p>

          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-4">
            <input
              type="text"
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="Nome (ex.: Juliana)"
              className="rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
            />
            <input
              type="text"
              value={contactRole}
              onChange={(e) => setContactRole(e.target.value)}
              placeholder="Função (ex.: Cerimonialista)"
              className="rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
            />
            <input
              type="text"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder="Telefone / WhatsApp"
              className="rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAddContact}
              className="inline-flex items-center justify-center gap-1 rounded-xl border border-olive/40 bg-olive-soft px-3 py-2 text-xs font-semibold text-olive hover:bg-olive hover:text-white"
            >
              <Plus className="h-4 w-4" />
              Adicionar Contato
            </button>
          </div>

          {contatos.length > 0 && (
            <ul className="mt-3 space-y-2">
              {contatos.map((c, idx) => (
                <li
                  key={`${c.nome}-${idx}`}
                  className="flex items-center justify-between rounded-xl border border-hairline bg-paper/50 px-3.5 py-2 text-xs"
                >
                  <span>
                    <strong className="text-ink">{c.nome}</strong>
                    {c.funcao ? ` · ${c.funcao}` : ''} — {c.telefone}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setContatos((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="text-warmgray hover:text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-2xl bg-olive px-5 py-3 text-xs font-semibold uppercase tracking-[0.15em] text-white transition hover:bg-olive-hover disabled:opacity-60"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Salvar Guia do Evento
          </button>
        </div>
      </form>
    </div>
  );
}
