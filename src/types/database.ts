export interface ContatoUtil {
  nome: string;
  funcao?: string;
  telefone: string;
}

export type PermissionModuleKey =
  | 'visao_geral'
  | 'convidados'
  | 'missoes'
  | 'cartoes'
  | 'cardapio'
  | 'guia'
  | 'fun'
  | 'quiz'
  | 'moderacao'
  | 'recepcao'
  | 'dj';

export interface PermissoesEquipe {
  cerimonialista?: PermissionModuleKey[];
  recepcao?: PermissionModuleKey[];
  dj?: PermissionModuleKey[];
}

export interface ConfiguracaoCasamento {
  id: number;
  nomes_noivos: string;
  data_casamento: string;
  pin_admin: string;
  pin_cerimonialista?: string | null;
  pin_recepcao?: string | null;
  pin_dj?: string | null;
  permissoes_equipe?: PermissoesEquipe | null;
  permitir_album_convidados: boolean;
  permitir_videos: boolean;
  inicio_envios?: string | null;
  fim_envios?: string | null;
  chave_pix?: string | null;
  nome_titular_pix?: string | null;
  meta_gravata?: number | null;
  orcamento_total?: number | null;
  endereco_evento?: string | null;
  link_maps?: string | null;
  link_waze?: string | null;
  dress_code?: string | null;
  paleta_cores?: string[] | null;
  contatos_uteis?: ContatoUtil[] | null;
  wifi_nome?: string | null;
  wifi_senha?: string | null;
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
  pontos_quiz: number;
  pontos_totais: number;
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

export interface Mesa {
  id: string;
  nome: string;
  capacidade: number;
  criado_em?: string;
}

export type LadoConvidado = 'Noiva' | 'Noivo' | 'Ambos';
export type VinculoConvidado = 'Família' | 'Amigo' | 'Padrinho';
export type StatusRsvp = 'Pendente' | 'Confirmado' | 'Recusado';
export type StatusPresenca = 'Pendente' | 'Presente' | 'Faltou';

export interface Convidado {
  id: string;
  nome: string;
  familia: string;
  lado: LadoConvidado | string;
  vinculo: VinculoConvidado | string;
  status_rsvp: StatusRsvp | string;
  restricoes_alimentares: string;
  musica_sugerida?: string;
  mesa_id: string | null;
  cartao_id: string | null;
  chegou: boolean;
  status_presenca: StatusPresenca | string;
  horario_checkin: string | null;
  criado_em?: string;
}

export interface QuizPergunta {
  id: string;
  pergunta: string;
  opcoes: string[];
  indice_correta: number;
  ordem: number;
}

export interface QuizResposta {
  id: string;
  cartao_id: string | null;
  nome_convidado: string;
  acertos: number;
  pontos_ganhos: number;
  criado_em: string;
}

export type AdminRole = 'noivos' | 'cerimonialista' | 'recepcao' | 'dj';
