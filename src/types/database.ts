export interface ConfiguracaoCasamento {
  id: number;
  nomes_noivos: string;
  data_casamento: string;
  pin_admin: string;
  permitir_album_convidados: boolean;
  permitir_videos: boolean;
}

export interface Missao {
  id: number | string;
  titulo: string;
  categoria: string;
  ativa: boolean;
  criado_em?: string;
}

export interface Cartao {
  id: number | string;
  codigo: string;
  numero_agente: number;
  nome_convidado: string | null;
  criado_em?: string;
}

export interface CartaoMissao {
  id: number | string;
  cartao_id: number | string;
  missao_id: number | string;
  ordem: number;
  missao?: Missao;
}

export type TipoMidia = 'imagem' | 'video';

export interface Envio {
  id: number | string;
  cartao_id: number | string;
  missao_id: number | string | null;
  titulo_missao: string;
  nome_convidado: string;
  url_midia: string;
  tipo_midia: TipoMidia;
  legenda: string | null;
  criado_em: string;
}

export interface RankingAgente {
  cartao_id: number | string;
  numero_agente: number;
  nome_convidado: string;
  codigo: string;
  total_cenas: number;
  missoes_principais: number;
  extras: number;
  ultima_atividade: string;
}

export type CardDesignStyle =
  | 'botanico'
  | 'minimalista'
  | 'campestre'
  | 'bordo'
  | 'kraft';
