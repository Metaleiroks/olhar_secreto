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
  | 'dj'
  | 'crm'
  | 'financeiro'
  | 'contrato'
  | 'equipe_dia'
  | 'modelos'
  | 'assistentes';

export interface PermissoesEquipe {
  cerimonialista?: PermissionModuleKey[];
  recepcao?: PermissionModuleKey[];
  dj?: PermissionModuleKey[];
}

export type TemaCorKey =
  | 'rosa'
  | 'oliva'
  | 'azul'
  | 'terracota'
  | 'dourado'
  | 'marsala';

export interface PerfilAssessoria {
  user_id: string;
  nome_assessoria: string;
  logo_url: string;
  slug_orcamento?: string | null;
  criado_em?: string;
}

export type ModulosAtivosKey =
  | 'missoes_album'
  | 'convidados_mesas'
  | 'cardapio'
  | 'guia_cronograma'
  | 'gravata_pix'
  | 'dj'
  | 'quiz_cofre'
  | 'equipe_dia'
  | 'financeiro_contrato';

export interface ModulosAtivos {
  missoes_album: boolean;
  convidados_mesas: boolean;
  cardapio: boolean;
  guia_cronograma: boolean;
  gravata_pix: boolean;
  dj: boolean;
  quiz_cofre: boolean;
  equipe_dia: boolean;
  financeiro_contrato: boolean;
}

export interface Evento {
  id: string;
  slug: string;
  nomes_noivos: string;
  tipo_evento: string;
  data_evento: string;
  local_evento: string;
  qtd_convidados: number;
  status: string;
  pin_noivos: string;
  pin_cerimonialista?: string | null;
  pin_recepcao?: string | null;
  pin_dj?: string | null;
  modulos_ativos: ModulosAtivos;
  tema_cor?: TemaCorKey | string | null;
  owner_id?: string | null;
  criado_em?: string;
  ativo_inicio?: string | null;
  ativo_fim?: string | null;
  album_expira_em?: string | null;
  album_vitalicio: boolean;
}

export interface ConfiguracaoCasamento {
  id: number;
  nomes_noivos: string;
  data_casamento: string;
  pin_admin: string;
  pin_assessoria?: string | null;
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
  nome_assessoria?: string | null;
  logo_url?: string | null;
  contratante_nome?: string | null;
  contratante_cpf?: string | null;
  contratante_endereco?: string | null;
  valor_assessoria?: number | null;
  forma_pagamento?: string | null;
  clausulas_extras?: string | null;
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
  evento_id?: string | null;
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
  evento_id?: string | null;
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
  evento_id?: string | null;
  criado_em?: string;
}

export interface CronogramaItem {
  id: string;
  horario: string;
  titulo: string;
  descricao: string;
  ordem: number;
  evento_id?: string | null;
}

export interface CotaGravata {
  id: string;
  titulo: string;
  descricao: string;
  valor: number;
  icone: string;
  ativa: boolean;
  evento_id?: string | null;
}

export interface ContribuicaoGravata {
  id: string;
  cota_id: string | null;
  nome_convidado: string;
  valor: number;
  recado: string | null;
  evento_id?: string | null;
  criado_em: string;
}

export interface PedidoMusica {
  id: string;
  titulo_musica: string;
  artista: string;
  nome_convidado: string;
  votos: number;
  status: string;
  evento_id?: string | null;
  criado_em: string;
}

export interface CofreMemoria {
  id: string;
  nome_convidado: string;
  mensagem: string | null;
  url_audio: string | null;
  evento_id?: string | null;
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
  evento_id?: string | null;
}

export interface TarefaCasal {
  id: string;
  titulo: string;
  prazo: string;
  concluida: boolean;
  evento_id?: string | null;
}

export interface Mesa {
  id: string;
  nome: string;
  capacidade: number;
  evento_id?: string | null;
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
  evento_id?: string | null;
  criado_em?: string;
}

export interface QuizPergunta {
  id: string;
  pergunta: string;
  opcoes: string[];
  indice_correta: number;
  ordem: number;
  evento_id?: string | null;
}

export interface QuizResposta {
  id: string;
  cartao_id: string | null;
  nome_convidado: string;
  acertos: number;
  pontos_ganhos: number;
  evento_id?: string | null;
  criado_em: string;
}

export type LeadEtapa = 'novo' | 'reuniao' | 'orcamento' | 'fechado' | 'perdido';

export interface LeadOrcamento {
  id: string;
  nome_cliente: string;
  whatsapp: string;
  email: string;
  tipo_evento: string;
  data_prevista: string;
  qtd_convidados: number;
  orcamento_estimado: number;
  etapa: LeadEtapa | string;
  observacoes: string;
  owner_id?: string | null;
  criado_em?: string;
}

export type StatusPagamentoParcela = 'Pendente' | 'Pago' | 'Atrasado';

export interface PagamentoParcela {
  id: string;
  descricao: string;
  fornecedor_nome: string;
  valor: number;
  data_vencimento: string;
  status: StatusPagamentoParcela | string;
  evento_id?: string | null;
  criado_em?: string;
}

export type StatusEquipeDia = 'Confirmado' | 'Chegou' | 'Faltou';

export interface EquipeDiaMembro {
  id: string;
  nome: string;
  funcao: string;
  telefone: string;
  horario_chegada: string;
  status: StatusEquipeDia | string;
  observacoes: string;
  evento_id?: string | null;
}

export interface ModeloEventoTarefa {
  titulo: string;
  prazo?: string;
}

export interface ModeloEventoCronograma {
  horario: string;
  titulo: string;
  descricao?: string;
}

export interface ModeloEvento {
  id: string;
  nome: string;
  tarefas_padrao: (string | ModeloEventoTarefa)[];
  cronograma_padrao: ModeloEventoCronograma[];
  owner_id?: string | null;
  criado_em?: string;
}

export interface Assistente {
  id: string;
  nome: string;
  cargo: string;
  pin: string;
  permissoes: PermissionModuleKey[];
  ativo: boolean;
  owner_id?: string | null;
}

export type AdminRole =
  | 'noivos'
  | 'cerimonialista'
  | 'recepcao'
  | 'dj'
  | 'assistente';
