export interface ContatoUtil {
  nome: string;
  funcao?: string;
  telefone: string;
}

export interface ConfiguracaoCasamento {
  id: number;
  nomes_noivos: string;
  data_casamento: string;
  pin_admin: string;
  pin_cerimonialista?: string | null;
  permitir_album_convidados: boolean;
  permitir_videos: boolean;
  inicio_envios?: string | null;
  fim_envios?: string | null;
  chave_pix?: string | null;
  nome_titular_pix?: string | null;
  meta_gravata?: number | null;
  endereco_evento?: string | null;
  link_maps?: string | null;
  link_waze?: string | null;
  dress_code?: string | null;
  paleta_cores?: string[] | null;
  contatos_uteis?: ContatoUtil[] | null;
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

export interface CardapioItem {
  id: string;
  categoria: string;
  titulo: string;
  descricao: string;
  url_foto: string;
  tags: string[];
  curtidas: number;
  ativo: boolean;
  criado_em?: string;
}

export interface CronogramaItem {
  id: string;
  horario: string;
  titulo: string;
  descricao: string;
  ordem: number;
}

export interface CotaGravata {
  id: string;
  titulo: string;
  descricao: string;
  valor: number;
  icone: string;
  ativa: boolean;
}

export interface ContribuicaoGravata {
  id: string;
  cota_id: string | null;
  nome_convidado: string;
  valor: number;
  recado: string | null;
  criado_em: string;
}

export interface PedidoMusica {
  id: string;
  titulo_musica: string;
  artista: string;
  nome_convidado: string;
  votos: number;
  status: string;
  criado_em: string;
}

export interface CofreMemoria {
  id: string;
  nome_convidado: string;
  mensagem: string | null;
  url_audio: string | null;
  criado_em: string;
}

export type StatusPagamentoFornecedor = 'Pendente' | 'Parcial' | 'Pago';

export interface Fornecedor {
  id: string;
  nome: string;
  categoria: string;
  telefone: string;
  valor_contrato: number;
  status_pagamento: StatusPagamentoFornecedor | string;
  observacoes: string;
}

export interface TarefaCasal {
  id: string;
  titulo: string;
  prazo: string;
  concluida: boolean;
}

export type AdminRole = 'noivos' | 'cerimonialista';
