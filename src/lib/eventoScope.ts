import type {
  ConfiguracaoCasamento,
  Evento,
  ModulosAtivos,
  ModulosAtivosKey,
} from '../types/database';
import { DEFAULT_CONFIG, fetchWeddingConfig, supabase } from './supabase';

export const DEFAULT_EVENT_SLUG = 'vitoria-e-luis';
export const LAST_EVENT_SLUG_KEY = 'missao_casamento_ultimo_slug';

export const DEFAULT_MODULOS_ATIVOS: ModulosAtivos = {
  missoes_album: true,
  convidados_mesas: true,
  cardapio: true,
  guia_cronograma: true,
  gravata_pix: true,
  dj: true,
  quiz_cofre: true,
  equipe_dia: true,
  financeiro_contrato: true,
};

export interface EventModuleDefinition {
  key: ModulosAtivosKey;
  question: string;
  shortLabel: string;
}

export const EVENT_MODULE_DEFINITIONS: EventModuleDefinition[] = [
  {
    key: 'missoes_album',
    question: 'Vai ter Jogo do Convidado Espião & Álbum?',
    shortLabel: 'Missões & Álbum',
  },
  {
    key: 'convidados_mesas',
    question: 'Vai ter Gestão de Convidados, RSVP & Mesas?',
    shortLabel: 'Convidados, RSVP & Mesas',
  },
  {
    key: 'cardapio',
    question: 'Vai ter Cardápio Digital?',
    shortLabel: 'Cardápio Digital',
  },
  {
    key: 'guia_cronograma',
    question: 'Vai ter Guia do Convidado & Cronograma?',
    shortLabel: 'Guia & Cronograma',
  },
  {
    key: 'gravata_pix',
    question: 'Vai ter Operação Gravata (Pix)?',
    shortLabel: 'Operação Gravata (Pix)',
  },
  {
    key: 'dj',
    question: 'Vai ter Painel do DJ & Pedidos de Música?',
    shortLabel: 'DJ & Músicas',
  },
  {
    key: 'quiz_cofre',
    question: 'Vai ter Quiz do Casal & Cofre de Memórias?',
    shortLabel: 'Quiz & Cofre',
  },
  {
    key: 'equipe_dia',
    question: 'Vai ter Controle de Equipe do Dia?',
    shortLabel: 'Equipe do Dia',
  },
  {
    key: 'financeiro_contrato',
    question: 'Os noivos terão acesso ao Controle Financeiro?',
    shortLabel: 'Financeiro',
  },
];

export function normalizeModulosAtivos(
  raw?: Partial<ModulosAtivos> | null
): ModulosAtivos {
  return {
    missoes_album: raw?.missoes_album ?? true,
    convidados_mesas: raw?.convidados_mesas ?? true,
    cardapio: raw?.cardapio ?? true,
    guia_cronograma: raw?.guia_cronograma ?? true,
    gravata_pix: raw?.gravata_pix ?? true,
    dj: raw?.dj ?? true,
    quiz_cofre: raw?.quiz_cofre ?? true,
    equipe_dia: raw?.equipe_dia ?? true,
    financeiro_contrato: raw?.financeiro_contrato ?? true,
  };
}

export function normalizeEvento(row: Record<string, unknown>): Evento {
  return {
    id: String(row.id),
    slug: String(row.slug || DEFAULT_EVENT_SLUG),
    nomes_noivos: String(row.nomes_noivos || 'Casal'),
    tipo_evento: String(row.tipo_evento || 'Casamento'),
    data_evento: String(row.data_evento || ''),
    local_evento: String(row.local_evento || ''),
    qtd_convidados: Number(row.qtd_convidados) || 0,
    status: String(row.status || 'Em planejamento'),
    pin_noivos: String(row.pin_noivos || ''),
    pin_cerimonialista: row.pin_cerimonialista ? String(row.pin_cerimonialista) : null,
    pin_recepcao: row.pin_recepcao ? String(row.pin_recepcao) : null,
    pin_dj: row.pin_dj ? String(row.pin_dj) : null,
    modulos_ativos: normalizeModulosAtivos(
      (row.modulos_ativos as Partial<ModulosAtivos> | null | undefined) ?? undefined
    ),
    tema_cor: row.tema_cor ? String(row.tema_cor) : 'rosa',
    owner_id: row.owner_id ? String(row.owner_id) : null,
    criado_em: row.criado_em ? String(row.criado_em) : undefined,
    ativo_inicio: row.ativo_inicio ? String(row.ativo_inicio) : null,
    ativo_fim: row.ativo_fim ? String(row.ativo_fim) : null,
    album_expira_em: row.album_expira_em ? String(row.album_expira_em) : null,
    album_vitalicio: row.album_vitalicio !== false,
  };
}

export function slugifyEventName(raw: string): string {
  return (raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' e ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-') || 'evento';
}

export async function fetchEventoBySlugOrDefault(
  slug?: string
): Promise<Evento | null> {
  const cleanSlug = (slug || '').trim().toLowerCase();

  if (cleanSlug) {
    const { data, error } = await supabase
      .from('eventos')
      .select('*')
      .ilike('slug', cleanSlug)
      .limit(1)
      .maybeSingle();

    if (error || !data) return null;
    return normalizeEvento(data as Record<string, unknown>);
  }

  // Fallback para evento padrão vitoria-e-luis ou o primeiro cadastrado
  const { data: defData } = await supabase
    .from('eventos')
    .select('*')
    .eq('slug', DEFAULT_EVENT_SLUG)
    .limit(1)
    .maybeSingle();

  if (defData) {
    return normalizeEvento(defData as Record<string, unknown>);
  }

  const { data: firstData } = await supabase
    .from('eventos')
    .select('*')
    .order('criado_em', { ascending: true })
    .limit(1)
    .maybeSingle();

  return firstData ? normalizeEvento(firstData as Record<string, unknown>) : null;
}

export async function fetchEventoById(id: string): Promise<Evento | null> {
  if (!id) return null;
  const { data, error } = await supabase
    .from('eventos')
    .select('*')
    .eq('id', id)
    .limit(1)
    .maybeSingle();

  if (error || !data) return null;
  return normalizeEvento(data as Record<string, unknown>);
}

export function mergeConfigWithEvento(
  cfg: ConfiguracaoCasamento,
  evento: Evento | null
): ConfiguracaoCasamento {
  if (!evento) return cfg;
  return {
    ...DEFAULT_CONFIG,
    ...cfg,
    nomes_noivos: evento.nomes_noivos || cfg.nomes_noivos,
    data_casamento: evento.data_evento || cfg.data_casamento,
    endereco_evento: evento.local_evento?.trim() || cfg.endereco_evento || '',
    pin_admin: evento.pin_noivos || cfg.pin_admin,
    pin_cerimonialista: evento.pin_cerimonialista || cfg.pin_cerimonialista,
    pin_recepcao: evento.pin_recepcao || cfg.pin_recepcao,
    pin_dj: evento.pin_dj || cfg.pin_dj,
    inicio_envios: evento.ativo_inicio ?? cfg.inicio_envios,
    fim_envios: evento.ativo_fim ?? cfg.fim_envios,
  };
}

export async function resolveEventoAndConfig(slug?: string): Promise<{
  evento: Evento | null;
  config: ConfiguracaoCasamento;
}> {
  const [cfg, ev] = await Promise.all([
    fetchWeddingConfig(),
    fetchEventoBySlugOrDefault(slug),
  ]);
  if (ev && typeof window !== 'undefined') {
    localStorage.setItem(LAST_EVENT_SLUG_KEY, ev.slug);
  }
  return {
    evento: ev,
    config: mergeConfigWithEvento(cfg, ev),
  };
}

export function buildEventUrl(
  slug: string | null | undefined,
  subPath = ''
): string {
  const cleanSlug = (slug || '').trim();
  const normalizedSub = subPath
    ? subPath.startsWith('/')
      ? subPath
      : `/${subPath}`
    : '';
  if (!cleanSlug) return normalizedSub || '/';
  return `/e/${cleanSlug}${normalizedSub}`;
}

export function formatDateTimePt(iso?: string | null): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(dt);
}

export interface EventAvailabilityResult {
  allowed: boolean;
  reason?:
    | 'not_found'
    | 'not_started'
    | 'ended'
    | 'album_expired'
    | 'module_disabled';
  title?: string;
  message?: string;
}

export function checkEventAvailability(
  evento: Evento | null,
  options?: { isAlbum?: boolean; moduleKey?: ModulosAtivosKey; slugProvided?: boolean }
): EventAvailabilityResult {
  if (!evento && options?.slugProvided) {
    return {
      allowed: false,
      reason: 'not_found',
      title: 'Evento não encontrado',
      message: 'Este link de evento não existe ou foi removido pela assessoria.',
    };
  }

  if (!evento) {
    return { allowed: true };
  }

  if (options?.moduleKey && !evento.modulos_ativos[options.moduleKey]) {
    return {
      allowed: false,
      reason: 'module_disabled',
      title: 'Recurso não habilitado',
      message: `Este módulo não está ativo no portal de ${evento.nomes_noivos}.`,
    };
  }

  const now = Date.now();

  if (options?.isAlbum) {
    if (!evento.album_vitalicio && evento.album_expira_em) {
      const exp = new Date(evento.album_expira_em).getTime();
      if (!Number.isNaN(exp) && now > exp) {
        return {
          allowed: false,
          reason: 'album_expired',
          title: 'Álbum encerrado',
          message: `O período de exibição do álbum de ${evento.nomes_noivos} expirou em ${formatDateTimePt(
            evento.album_expira_em
          )}.`,
        };
      }
    }
    return { allowed: true };
  }

  if (evento.ativo_inicio) {
    const start = new Date(evento.ativo_inicio).getTime();
    if (!Number.isNaN(start) && now < start) {
      return {
        allowed: false,
        reason: 'not_started',
        title: 'O portal ainda não abriu',
        message: `As interações de ${evento.nomes_noivos} serão liberadas em ${formatDateTimePt(
          evento.ativo_inicio
        )}.`,
      };
    }
  }

  if (evento.ativo_fim) {
    const end = new Date(evento.ativo_fim).getTime();
    if (!Number.isNaN(end) && now > end) {
      return {
        allowed: false,
        reason: 'ended',
        title: 'Evento encerrado',
        message: `As interações de ${evento.nomes_noivos} foram encerradas em ${formatDateTimePt(
          evento.ativo_fim
        )}.`,
      };
    }
  }

  return { allowed: true };
}

/**
 * Extrai duas iniciais elegantes do nome do casal (ex: "Vitória & Luis" -> "VL")
 * para o selo de cera minimalista e brasão floral.
 */
export function extractCoupleInitials(names: string): string {
  const cleaned = (names || '').trim();
  if (!cleaned) return 'V L';
  if (cleaned.includes('&')) {
    const parts = cleaned
      .split('&')
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0].toUpperCase()} ${parts[1][0].toUpperCase()}`;
    }
  }
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0].toUpperCase()} ${words[1][0].toUpperCase()}`;
  }
  return cleaned.slice(0, 2).toUpperCase();
}

export function generateRandomUniquePin(
  usedPins: Set<string>,
  length = 4
): string {
  const min = Math.pow(10, Math.max(3, length - 1));
  const max = Math.pow(10, length) - 1;
  for (let i = 0; i < 300; i += 1) {
    const candidate = String(Math.floor(min + Math.random() * (max - min + 1)));
    if (!usedPins.has(candidate)) {
      usedPins.add(candidate);
      return candidate;
    }
  }
  const fallback = String(Date.now()).slice(-6);
  usedPins.add(fallback);
  return fallback;
}
