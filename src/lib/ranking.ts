import type { Cartao, Envio, QuizResposta, RankingAgente } from '../types/database';

export const POINTS_PER_SCENE = 50;
export const POINTS_PER_QUIZ_HIT = 25;

/**
 * Calcula o ranking ao vivo dos agentes a partir dos cartões, envios e pontos do Quiz.
 * Cada cena capturada (missões principais únicas + extras) vale 50 pts;
 * cada acerto no Quiz soma +25 pts (pontos_ganhos em quiz_respostas).
 */
export function computeLiveRanking(
  cartoes: Cartao[],
  envios: Envio[],
  quizRespostas: QuizResposta[] = []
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
    pontos_quiz: number;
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
        pontos_quiz: 0,
        ultima_atividade: envio.criado_em,
      };
      accMap.set(key, entry);
    }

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

  // Soma pontos do Quiz vinculados ao cartao_id (ou por nome quando não há cartao_id)
  for (const qr of quizRespostas) {
    const pts = Number(qr.pontos_ganhos) || 0;
    if (qr.cartao_id) {
      const key = String(qr.cartao_id);
      const card = cardMap.get(key);
      let entry = accMap.get(key);
      if (!entry) {
        const numeroAgente = card?.numero_agente ?? 0;
        entry = {
          cartao_id: qr.cartao_id,
          numero_agente: numeroAgente,
          nome_convidado:
            card?.nome_convidado?.trim() ||
            qr.nome_convidado?.trim() ||
            `Agente Nº ${numeroAgente || '?'}`,
          codigo: card?.codigo ?? '',
          mainMissionIds: new Set<string>(),
          extras: 0,
          pontos_quiz: 0,
          ultima_atividade: qr.criado_em,
        };
        accMap.set(key, entry);
      }
      entry.pontos_quiz += pts;
      if (qr.criado_em > entry.ultima_atividade) {
        entry.ultima_atividade = qr.criado_em;
      }
    } else if (qr.nome_convidado?.trim() && pts > 0) {
      const guestKey = `quiz:${qr.nome_convidado.trim().toLowerCase()}`;
      const existing = accMap.get(guestKey);
      if (existing) {
        existing.pontos_quiz += pts;
      } else {
        accMap.set(guestKey, {
          cartao_id: guestKey,
          numero_agente: 0,
          nome_convidado: qr.nome_convidado.trim(),
          codigo: '',
          mainMissionIds: new Set<string>(),
          extras: 0,
          pontos_quiz: pts,
          ultima_atividade: qr.criado_em,
        });
      }
    }
  }

  const ranking: RankingAgente[] = Array.from(accMap.values()).map((item) => {
    const missoes_principais = item.mainMissionIds.size;
    const total_cenas = missoes_principais + item.extras;
    const pontos_totais = total_cenas * POINTS_PER_SCENE + item.pontos_quiz;
    return {
      cartao_id: item.cartao_id,
      numero_agente: item.numero_agente,
      nome_convidado: item.nome_convidado,
      codigo: item.codigo,
      total_cenas,
      missoes_principais,
      extras: item.extras,
      pontos_quiz: item.pontos_quiz,
      pontos_totais,
      ultima_atividade: item.ultima_atividade,
    };
  });

  ranking.sort((a, b) => {
    if (b.pontos_totais !== a.pontos_totais) return b.pontos_totais - a.pontos_totais;
    if (b.total_cenas !== a.total_cenas) return b.total_cenas - a.total_cenas;
    if (b.missoes_principais !== a.missoes_principais) {
      return b.missoes_principais - a.missoes_principais;
    }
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
