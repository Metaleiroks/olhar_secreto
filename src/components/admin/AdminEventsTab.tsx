import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  Check,
  Copy,
  ExternalLink,
  Heart,
  KeyRound,
  Plus,
  Search,
  Settings2,
  Trash2,
  Users,
} from 'lucide-react';
import type { Assistente, Evento } from '../../types/database';
import {
  buildEventUrl,
  EVENT_MODULE_DEFINITIONS,
  formatDateTimePt,
} from '../../lib/eventoScope';
import { EVENT_THEME_PRESETS, resolveEventThemeKey } from '../../lib/eventThemes';
import { supabase } from '../../lib/supabase';
import { EventWizardModal } from './EventWizardModal';

interface AdminEventsTabProps {
  ownerId: string;
  eventos: Evento[];
  assistentes: Assistente[];
  pinAssessoria: string;
  onOpenEvento: (evento: Evento) => void;
  onRefresh: () => Promise<void>;
}

export function AdminEventsTab({
  ownerId,
  eventos,
  assistentes,
  pinAssessoria,
  onOpenEvento,
  onRefresh,
}: AdminEventsTabProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Todos');
  const [wizardOpen, setWizardOpen] = useState(false);
  const [editingEvento, setEditingEvento] = useState<Evento | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return eventos.filter((ev) => {
      if (statusFilter !== 'Todos' && ev.status !== statusFilter) return false;
      if (!q) return true;
      return (
        ev.nomes_noivos.toLowerCase().includes(q) ||
        ev.slug.toLowerCase().includes(q) ||
        (ev.local_evento || '').toLowerCase().includes(q)
      );
    });
  }, [eventos, search, statusFilter]);

  async function handleCopyEventUrl(ev: Evento) {
    const fullUrl = `${origin}${buildEventUrl(ev.slug, '')}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedId(ev.id);
      window.setTimeout(() => setCopiedId(null), 2200);
    } catch {
      // noop
    }
  }

  async function handleDeleteEvento(ev: Evento) {
    if (
      !window.confirm(
        `Tem certeza que deseja excluir o evento "${ev.nomes_noivos}" (/e/${ev.slug})? Essa ação não pode ser desfeita.`
      )
    ) {
      return;
    }
    const { error } = await supabase.from('eventos').delete().eq('id', ev.id);
    if (!error) {
      await onRefresh();
    }
  }

  return (
    <div className="space-y-6">
      {wizardOpen && (
        <EventWizardModal
          isOpen={wizardOpen}
          ownerId={ownerId}
          editingEvento={editingEvento}
          existingEventos={eventos}
          assistentes={assistentes}
          pinAssessoria={pinAssessoria}
          onClose={() => {
            setWizardOpen(false);
            setEditingEvento(null);
          }}
          onSaved={async () => {
            await onRefresh();
          }}
        />
      )}

      {/* Cabeçalho e CTA principal */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-hairline bg-card p-6 shadow-editorial sm:flex-row sm:items-center">
        <div>
          <p className="micro-label">PAINEL DA ASSESSORIA · MÚLTIPLOS CLIENTES</p>
          <h2 className="font-editorial mt-1 flex items-center gap-2 text-3xl font-medium italic text-ink">
            <Heart className="h-5 w-5 text-olive" />
            Meus Eventos &amp; Clientes ({eventos.length})
          </h2>
          <p className="mt-1 text-xs text-warmgray">
            Gerencie cada casal separadamente, defina módulos contratados, PINs e
            links exclusivos.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingEvento(null);
            setWizardOpen(true);
          }}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-olive px-5 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-white shadow-editorial transition hover:bg-olive-hover"
        >
          <Plus className="h-4 w-4" />
          + Novo Cliente / Evento
        </button>
      </div>

      {/* Busca e filtro */}
      <div className="flex flex-col gap-3 rounded-2xl border border-hairline bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-warmgray" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar casal, slug ou local..."
            className="w-full rounded-xl border border-hairline bg-paper/60 py-2 pl-10 pr-3.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {['Todos', 'Em planejamento', 'Confirmado', 'Realizado'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                statusFilter === st
                  ? 'bg-olive text-white'
                  : 'border border-hairline bg-paper text-warmgray hover:text-ink'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Lista de Eventos */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-hairline bg-card p-10 text-center shadow-editorial">
          <p className="font-editorial text-2xl italic text-ink">
            Nenhum evento encontrado
          </p>
          <p className="mt-1 text-sm text-warmgray">
            Clique em &ldquo;+ Novo Cliente / Evento&rdquo; para cadastrar seu primeiro
            evento.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((ev) => {
            const activeModules = EVENT_MODULE_DEFINITIONS.filter(
              (m) => ev.modulos_ativos[m.key]
            );
            const publicUrl = buildEventUrl(ev.slug, '');
            const evTheme = EVENT_THEME_PRESETS[resolveEventThemeKey(ev.tema_cor)];

            return (
              <article
                key={ev.id}
                className="flex flex-col justify-between rounded-3xl border border-hairline bg-card p-6 shadow-editorial transition hover:border-olive/45"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-olive-soft px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-olive">
                          {ev.tipo_evento}
                        </span>
                        <span className="rounded-full border border-hairline bg-paper px-2.5 py-0.5 text-[10px] font-medium text-warmgray">
                          {ev.status}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full border border-hairline bg-paper px-2 py-0.5 text-[10px] font-medium text-warmgray">
                          <span
                            style={{ backgroundColor: evTheme.primary }}
                            className="h-2.5 w-2.5 rounded-full"
                          />
                          {evTheme.label}
                        </span>
                      </div>
                      <h3 className="font-editorial mt-2 text-3xl font-medium italic text-ink">
                        {ev.nomes_noivos}
                      </h3>
                      <p className="mt-0.5 text-xs text-warmgray">
                        {ev.data_evento || 'Data a definir'}
                        {ev.local_evento ? ` · ${ev.local_evento}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingEvento(ev);
                          setWizardOpen(true);
                        }}
                        title="Editar dados, validade e módulos"
                        className="rounded-xl border border-hairline bg-paper p-2 text-warmgray transition hover:border-olive/50 hover:text-olive"
                      >
                        <Settings2 className="h-4 w-4" />
                      </button>
                      {eventos.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteEvento(ev)}
                          title="Excluir evento"
                          className="rounded-xl border border-hairline bg-paper p-2 text-warmgray transition hover:border-red-200 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Métricas rápidas PINs & Validade */}
                  <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-2xl border border-hairline bg-paper/55 p-3 text-xs">
                    <div className="flex items-center gap-2">
                      <KeyRound className="h-3.5 w-3.5 shrink-0 text-olive" />
                      <span>
                        PIN Noivos:{' '}
                        <strong className="font-mono text-ink">
                          {ev.pin_noivos}
                        </strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Users className="h-3.5 w-3.5 shrink-0 text-olive" />
                      <span>{ev.qtd_convidados || 0} convidados est.</span>
                    </div>
                    <div className="col-span-2 flex items-center gap-2 text-[11px] text-warmgray">
                      <CalendarClock className="h-3.5 w-3.5 shrink-0 text-olive" />
                      <span>
                        {ev.ativo_inicio || ev.ativo_fim
                          ? `Ativo: ${formatDateTimePt(ev.ativo_inicio) || 'Sempre'} até ${
                              formatDateTimePt(ev.ativo_fim) || 'Sem fim'
                            }`
                          : 'Portal sem limite de data'}{' '}
                        ·{' '}
                        {ev.album_vitalicio
                          ? 'Álbum Vitalício'
                          : `Álbum até ${formatDateTimePt(ev.album_expira_em) || '-'}`}
                      </span>
                    </div>
                  </div>

                  {/* Badges dos módulos ativos */}
                  <div className="mt-3">
                    <p className="micro-label mb-1.5">
                      MÓDULOS ATIVOS ({activeModules.length}/9)
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {activeModules.map((m) => (
                        <span
                          key={m.key}
                          className="rounded-full border border-olive/25 bg-olive-soft/45 px-2.5 py-0.5 text-[10px] font-medium text-ink"
                        >
                          {m.shortLabel}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Ações & Link Exclusivo */}
                <div className="mt-5 space-y-2.5 border-t border-hairline pt-4">
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-hairline bg-paper/70 px-3 py-2 text-xs">
                    <span className="truncate font-mono text-[11px] text-warmgray">
                      {publicUrl}
                    </span>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCopyEventUrl(ev)}
                        className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-ink shadow-sm hover:text-olive"
                      >
                        {copiedId === ev.id ? (
                          <>
                            <Check className="h-3 w-3 text-olive" />
                            Copiado
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Copiar
                          </>
                        )}
                      </button>
                      <a
                        href={publicUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-hairline bg-white px-2.5 py-1 text-[11px] font-medium text-warmgray hover:text-ink"
                      >
                        <ExternalLink className="h-3 w-3" />
                        Abrir Site
                      </a>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenEvento(ev)}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-olive px-4 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-olive-hover"
                  >
                    Abrir Evento
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
