import type { Cartao, Envio, RankingAgente } from '../types/database';

/**
 * Calcula o ranking ao vivo dos agentes a partir dos cartões e envios.
 * Missões principais (missao_id != null) são contadas de forma única por missão do cartão,
 * somadas aos flagras extras (missao_id == null).
 */
export function computeLiveRanking(
  cartoes: Cartao[],
  envios: Envio[]
): RankingAgente[] {
  const cardMap = new Map<string, Cartao>();
  for (const c of cartoes) {
    cardMap.set(String(c.id), c);
  }

  interface Acc {
    cartao_id: number | string;
    numero_agente: number;
    nome_convidado: string;
    codigo: string;
    mainMissionIds: Set<string>;
    extras: number;
    ultima_atividade: string;
  }

  const accMap = new Map<string, Acc>();

  for (const envio of envios) {
    const key = String(envio.cartao_id);
    const card = cardMap.get(key);
    let entry = accMap.get(key);

    if (!entry) {
      const numeroAgente = card?.numero_agente ?? 0;
      const nomeConvidado =
        envio.nome_convidado?.trim() ||
        card?.nome_convidado?.trim() ||
        `Agente Nº ${numeroAgente || '?'}`;

      entry = {
        cartao_id: envio.cartao_id,
        numero_agente: numeroAgente,
        nome_convidado: nomeConvidado,
        codigo: card?.codigo ?? '',
        mainMissionIds: new Set<string>(),
        extras: 0,
        ultima_atividade: envio.criado_em,
      };
      accMap.set(key, entry);
    }

    // Atualiza para o nome mais recente do cartão se existir
    if (card?.nome_convidado?.trim()) {
      entry.nome_convidado = card.nome_convidado.trim();
    }

    if (envio.missao_id !== null && envio.missao_id !== undefined) {
      entry.mainMissionIds.add(String(envio.missao_id));
    } else {
      entry.extras += 1;
    }

    if (envio.criado_em > entry.ultima_atividade) {
      entry.ultima_atividade = envio.criado_em;
    }
  }

  const ranking: RankingAgente[] = Array.from(accMap.values()).map((item) => {
    const missoes_principais = item.mainMissionIds.size;
    return {
      cartao_id: item.cartao_id,
      numero_agente: item.numero_agente,
      nome_convidado: item.nome_convidado,
      codigo: item.codigo,
      total_cenas: missoes_principais + item.extras,
      missoes_principais,
      extras: item.extras,
      ultima_atividade: item.ultima_atividade,
    };
  });

  ranking.sort((a, b) => {
    if (b.total_cenas !== a.total_cenas) return b.total_cenas - a.total_cenas;
    if (b.missoes_principais !== a.missoes_principais) {
      return b.missoes_principais - a.missoes_principais;
    }
    // Quem alcançou primeiro fica na frente
    if (a.ultima_atividade !== b.ultima_atividade) {
      return a.ultima_atividade.localeCompare(b.ultima_atividade);
    }
    return a.numero_agente - b.numero_agente;
  });

  return ranking;
}

export function formatRelativeTimePt(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';

  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 60) return 'agora mesmo';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `há ${diffMinutes} min`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `há ${diffHours} h`;

  return date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateTimePt(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}
