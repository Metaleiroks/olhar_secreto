import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  CalendarClock,
  CreditCard,
  Eye,
  EyeOff,
  FileText,
  Gift,
  Heart,
  HelpCircle,
  Images,
  Kanban,
  KeyRound,
  Layers,
  LayoutDashboard,
  ListChecks,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Menu,
  Monitor,
  Printer,
  Settings2,
  ShieldAlert,
  Sparkles,
  UserCheck,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type {
  AdminRole,
  Assistente,
  CardapioItem,
  CardDesignStyle,
  Cartao,
  CartaoMissao,
  CofreMemoria,
  ConfiguracaoCasamento,
  ContribuicaoGravata,
  Convidado,
  CotaGravata,
  CronogramaItem,
  Envio,
  EquipeDiaMembro,
  Evento,
  Fornecedor,
  LeadOrcamento,
  Mesa,
  Missao,
  ModeloEvento,
  ModulosAtivosKey,
  PagamentoParcela,
  PedidoMusica,
  PerfilAssessoria,
  PermissionModuleKey,
  QuizPergunta,
  QuizResposta,
  TarefaCasal,
} from '../types/database';
import { DEFAULT_CONFIG, fetchWeddingConfig, supabase } from '../lib/supabase';
import {
  buildEventUrl,
  mergeConfigWithEvento,
  normalizeEvento,
  slugifyEventName,
} from '../lib/eventoScope';
import { useEventTheme } from '../lib/eventThemes';
import { computeLiveRanking } from '../lib/ranking';
import { AdminEventsTab } from '../components/admin/AdminEventsTab';
import { EventWizardModal } from '../components/admin/EventWizardModal';
import { AdminOverviewTab } from '../components/admin/AdminOverviewTab';
import { AdminGuestsTab } from '../components/admin/AdminGuestsTab';
import { AdminMissionsTab } from '../components/admin/AdminMissionsTab';
import { AdminCardsTab } from '../components/admin/AdminCardsTab';
import { AdminModerationTab } from '../components/admin/AdminModerationTab';
import { AdminCardapioTab } from '../components/admin/AdminCardapioTab';
import { AdminGuideTab } from '../components/admin/AdminGuideTab';
import { AdminFunTab } from '../components/admin/AdminFunTab';
import { AdminQuizCofreTab } from '../components/admin/AdminQuizCofreTab';
import { AdminCrmTab } from '../components/admin/AdminCrmTab';
import { AdminFinanceiroTab } from '../components/admin/AdminFinanceiroTab';
import { AdminContractTasksTab } from '../components/admin/AdminContractTasksTab';
import { AdminTeamDayTab } from '../components/admin/AdminTeamDayTab';
import { AdminTemplatesTab } from '../components/admin/AdminTemplatesTab';
import { AdminAssistantsTab } from '../components/admin/AdminAssistantsTab';

type OfficeTab = 'eventos' | 'crm' | 'modelos' | 'assistentes';

type EventAdminTab =
  | 'overview'
  | 'guests'
  | 'cards'
  | 'missions'
  | 'moderation'
  | 'cardapio'
  | 'guide'
  | 'fun'
  | 'quiz'
  | 'financeiro'
  | 'contrato'
  | 'equipe_dia';

type LoginModeTab = 'assessoria' | 'assistente';

interface EventSidebarItem {
  id: EventAdminTab;
  permKey: PermissionModuleKey;
  moduleFlag?: ModulosAtivosKey;
  alternateModuleFlag?: ModulosAtivosKey;
  assessoriaOnly?: boolean;
  label: string;
  icon: typeof LayoutDashboard;
}

interface EventSidebarGroup {
  title: string;
  items: EventSidebarItem[];
}

const EVENT_SIDEBAR_GROUPS: EventSidebarGroup[] = [
  {
    title: 'Evento & Convidados',
    items: [
      { id: 'overview', permKey: 'visao_geral', label: 'Visão Geral & Config', icon: LayoutDashboard },
      { id: 'guests', permKey: 'convidados', moduleFlag: 'convidados_mesas', label: 'Convidados & Mesas', icon: Users },
      { id: 'cards', permKey: 'cartoes', moduleFlag: 'missoes_album', label: 'Cartões & Impressão', icon: Printer },
      { id: 'missions', permKey: 'missoes', moduleFlag: 'missoes_album', label: 'Banco de Missões', icon: ListChecks },
      { id: 'moderation', permKey: 'moderacao', moduleFlag: 'missoes_album', label: 'Moderação do Álbum', icon: ShieldAlert },
    ],
  },
  {
    title: 'Experiência da Festa',
    items: [
      { id: 'cardapio', permKey: 'cardapio', moduleFlag: 'cardapio', label: 'Cardápio', icon: UtensilsCrossed },
      { id: 'guide', permKey: 'guia', moduleFlag: 'guia_cronograma', label: 'Guia & Cronograma', icon: CalendarClock },
      { id: 'fun', permKey: 'fun', moduleFlag: 'gravata_pix', alternateModuleFlag: 'dj', label: 'Gravata Pix & DJ', icon: Gift },
      { id: 'quiz', permKey: 'quiz', moduleFlag: 'quiz_cofre', label: 'Quiz & Cofre', icon: HelpCircle },
    ],
  },
  {
    title: 'Gestão & Operação do Dia',
    items: [
      { id: 'financeiro', permKey: 'financeiro', moduleFlag: 'financeiro_contrato', label: 'Fornecedores & Financeiro', icon: CreditCard },
      { id: 'contrato', permKey: 'contrato', assessoriaOnly: true, label: 'Contrato & Tarefas', icon: FileText },
      { id: 'equipe_dia', permKey: 'equipe_dia', moduleFlag: 'equipe_dia', label: 'Equipe do Dia', icon: UserCheck },
    ],
  },
];

const OFFICE_ITEMS: {
  id: OfficeTab;
  permKey?: PermissionModuleKey;
  masterOnly?: boolean;
  label: string;
  icon: typeof Heart;
}[] = [
  { id: 'eventos', label: 'Meus Eventos / Clientes', icon: Heart },
  { id: 'crm', permKey: 'crm', label: 'Funil & Orçamentos', icon: Kanban },
  { id: 'modelos', permKey: 'modelos', label: 'Modelos de Evento', icon: Layers },
  { id: 'assistentes', masterOnly: true, label: 'Assistentes & Marca Própria', icon: KeyRound },
];

const ADMIN_ROLE_KEY = 'missao_casamento_admin_role';
const ADMIN_OWNER_ID_KEY = 'missao_casamento_admin_owner_id';
const ADMIN_ASSISTANT_ID_KEY = 'missao_casamento_assistant_id';
const ADMIN_SELECTED_EVENT_KEY = 'missao_casamento_selected_evento_id';

function translateAuthError(message: string): string {
  const lower = (message || '').toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'E-mail ou senha inválidos. Confira suas credenciais.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Confirme seu e-mail no Supabase antes de fazer login.';
  }
  if (lower.includes('already registered')) {
    return 'Este e-mail já possui conta cadastrada. Faça login.';
  }
  if (lower.includes('password should be at least')) {
    return 'A senha deve ter pelo menos 6 caracteres.';
  }
  if (lower.includes('too many requests')) {
    return 'Muitas tentativas seguidas. Aguarde um instante e tente novamente.';
  }
  return message || 'Não foi possível autenticar. Tente novamente.';
}

export function AdminPage() {
  const [loading, setLoading] = useState(true);
  const [eventLoading, setEventLoading] = useState(false);

  const [config, setConfig] = useState<ConfiguracaoCasamento>(DEFAULT_CONFIG);
  const [perfil, setPerfil] = useState<PerfilAssessoria | null>(null);
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [assistentes, setAssistentes] = useState<Assistente[]>([]);
  const [leads, setLeads] = useState<LeadOrcamento[]>([]);
  const [modelos, setModelos] = useState<ModeloEvento[]>([]);
  const [missoes, setMissoes] = useState<Missao[]>([]);

  const [role, setRole] = useState<AdminRole | null>(() => {
    const saved = sessionStorage.getItem(ADMIN_ROLE_KEY);
    return saved === 'noivos' ||
      saved === 'cerimonialista' ||
      saved === 'assistente'
      ? saved
      : null;
  });
  const [ownerId, setOwnerId] = useState<string | null>(() =>
    sessionStorage.getItem(ADMIN_OWNER_ID_KEY)
  );
  const [assistantId, setAssistantId] = useState<string | null>(() =>
    sessionStorage.getItem(ADMIN_ASSISTANT_ID_KEY)
  );
  const [selectedEventoId, setSelectedEventoId] = useState<string | null>(() =>
    sessionStorage.getItem(ADMIN_SELECTED_EVENT_KEY)
  );
  const [authUserEmail, setAuthUserEmail] = useState<string | null>(null);

  // Estados de Login
  const [loginTab, setLoginTab] = useState<LoginModeTab>('assessoria');
  const [isSignUpMode, setIsSignUpMode] = useState(false);
  const [nomeAssessoriaInput, setNomeAssessoriaInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSuccessMsg, setAuthSuccessMsg] = useState('');

  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  // Navegação & Modais
  const [officeTab, setOfficeTab] = useState<OfficeTab>('eventos');
  const [eventTab, setEventTab] = useState<EventAdminTab>('overview');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [designStyle, setDesignStyle] = useState<CardDesignStyle>('campestre');
  const [editingOpenEventoModal, setEditingOpenEventoModal] = useState(false);

  // Dados isolados por evento selecionado
  const [cartoes, setCartoes] = useState<Cartao[]>([]);
  const [cartaoMissoes, setCartaoMissoes] = useState<CartaoMissao[]>([]);
  const [envios, setEnvios] = useState<Envio[]>([]);
  const [convidados, setConvidados] = useState<Convidado[]>([]);
  const [mesas, setMesas] = useState<Mesa[]>([]);
  const [cardapio, setCardapio] = useState<CardapioItem[]>([]);
  const [cronograma, setCronograma] = useState<CronogramaItem[]>([]);
  const [cotas, setCotas] = useState<CotaGravata[]>([]);
  const [contribuicoes, setContribuicoes] = useState<ContribuicaoGravata[]>([]);
  const [pedidosMusica, setPedidosMusica] = useState<PedidoMusica[]>([]);
  const [quizPerguntas, setQuizPerguntas] = useState<QuizPergunta[]>([]);
  const [quizRespostas, setQuizRespostas] = useState<QuizResposta[]>([]);
  const [memorias, setMemorias] = useState<CofreMemoria[]>([]);
  const [fornecedores, setFornecedores] = useState<Fornecedor[]>([]);
  const [tarefas, setTarefas] = useState<TarefaCasal[]>([]);
  const [pagamentos, setPagamentos] = useState<PagamentoParcela[]>([]);
  const [equipeDia, setEquipeDia] = useState<EquipeDiaMembro[]>([]);

  // Garante linha inicial em perfis_assessoria para um ownerId
  const ensureAssessoriaPerfil = useCallback(
    async (
      uid: string,
      emailHint?: string,
      preferredName?: string
    ): Promise<PerfilAssessoria | null> => {
      if (!uid) return null;
      const { data: existing } = await supabase
        .from('perfis_assessoria')
        .select('*')
        .eq('user_id', uid)
        .limit(1)
        .maybeSingle();

      if (existing) {
        return existing as PerfilAssessoria;
      }

      const defaultName =
        preferredName?.trim() ||
        (emailHint ? `Assessoria ${emailHint.split('@')[0]}` : 'Minha Assessoria');
      const { data: created } = await supabase
        .from('perfis_assessoria')
        .upsert(
          {
            user_id: uid,
            nome_assessoria: defaultName,
            logo_url: '',
            slug_orcamento: slugifyEventName(
              emailHint?.split('@')[0] || uid.slice(0, 8)
            ),
          },
          { onConflict: 'user_id' }
        )
        .select()
        .maybeSingle();

      return (created as PerfilAssessoria | null) ?? null;
    },
    []
  );

  // Carregamento SaaS estritamente isolado por owner_id (ou por evento_id para Noivos)
  const loadScopeContext = useCallback(async () => {
    try {
      const [cfg, missoesRes, sessionRes] = await Promise.all([
        fetchWeddingConfig(),
        supabase.from('missoes').select('*').order('criado_em', { ascending: false }),
        supabase.auth.getSession(),
      ]);

      setConfig(cfg);
      setMissoes((missoesRes.data ?? []) as Missao[]);

      const savedRole = sessionStorage.getItem(ADMIN_ROLE_KEY) as AdminRole | null;
      const savedOwnerId = sessionStorage.getItem(ADMIN_OWNER_ID_KEY);
      const savedSelectedEventId = sessionStorage.getItem(ADMIN_SELECTED_EVENT_KEY);
      const sessionUser = sessionRes.data?.session?.user ?? null;

      // Caso 1: Modo Noivos (entrou por /noivos com PIN exclusivo do evento)
      if (savedRole === 'noivos' && savedSelectedEventId) {
        const { data: evRow } = await supabase
          .from('eventos')
          .select('*')
          .eq('id', savedSelectedEventId)
          .limit(1)
          .maybeSingle();

        if (evRow) {
          const parsedEv = normalizeEvento(evRow as Record<string, unknown>);
          setEventos([parsedEv]);
          setRole('noivos');
          setSelectedEventoId(parsedEv.id);
          setOwnerId(parsedEv.owner_id ?? null);
          setPerfil(null);
          setLeads([]);
          setModelos([]);
          setAssistentes([]);
          return;
        }
      }

      // Caso 2: Assessoria autenticada com Supabase Auth (owner_id = session.user.id)
      const activeAssessorOwnerId =
        sessionUser?.id || (savedRole !== 'noivos' ? savedOwnerId : null);

      if (sessionUser) {
        setAuthUserEmail(sessionUser.email || null);
        sessionStorage.setItem(ADMIN_ROLE_KEY, 'cerimonialista');
        sessionStorage.setItem(ADMIN_OWNER_ID_KEY, sessionUser.id);
        setRole('cerimonialista');
        setOwnerId(sessionUser.id);
      }

      if (activeAssessorOwnerId) {
        const [perfilRes, evRes, leadsRes, modRes, assRes] = await Promise.all([
          supabase
            .from('perfis_assessoria')
            .select('*')
            .eq('user_id', activeAssessorOwnerId)
            .limit(1)
            .maybeSingle(),
          supabase
            .from('eventos')
            .select('*')
            .eq('owner_id', activeAssessorOwnerId)
            .order('criado_em', { ascending: true }),
          supabase
            .from('leads_orcamento')
            .select('*')
            .eq('owner_id', activeAssessorOwnerId)
            .order('criado_em', { ascending: false }),
          supabase
            .from('modelos_evento')
            .select('*')
            .eq('owner_id', activeAssessorOwnerId)
            .order('criado_em', { ascending: false }),
          supabase
            .from('assistentes')
            .select('*')
            .eq('owner_id', activeAssessorOwnerId)
            .order('nome', { ascending: true }),
        ]);

        const resolvedPerfil = perfilRes.data
          ? (perfilRes.data as PerfilAssessoria)
          : sessionUser
            ? await ensureAssessoriaPerfil(sessionUser.id, sessionUser.email)
            : null;

        setPerfil(resolvedPerfil);
        setEventos(
          ((evRes.data ?? []) as Record<string, unknown>[]).map(normalizeEvento)
        );
        setLeads((leadsRes.data ?? []) as LeadOrcamento[]);
        setModelos((modRes.data ?? []) as ModeloEvento[]);
        setAssistentes((assRes.data ?? []) as Assistente[]);
        return;
      }

      // Não logado: limpa listas multi-tenant
      setPerfil(null);
      setEventos([]);
      setLeads([]);
      setModelos([]);
      setAssistentes([]);
    } catch (err) {
      console.error('Erro ao carregar painel:', err);
    } finally {
      setLoading(false);
    }
  }, [ensureAssessoriaPerfil]);

  // Carrega APENAS os dados do evento aberto usando filtro evento_id
  const loadSelectedEventData = useCallback(async (eventoId: string) => {
    if (!eventoId) return;
    setEventLoading(true);
    try {
      const [
        cartoesRes,
        enviosRes,
        guestsRes,
        mesasRes,
        cardapioRes,
        cronogramaRes,
        cotasRes,
        contribRes,
        musicasRes,
        quizQRes,
        quizRRes,
        memoriasRes,
        fornecedoresRes,
        tarefasRes,
        pagamentosRes,
        equipeRes,
      ] = await Promise.all([
        supabase
          .from('cartoes')
          .select('*')
          .eq('evento_id', eventoId)
          .order('numero_agente', { ascending: true }),
        supabase
          .from('envios')
          .select('*')
          .eq('evento_id', eventoId)
          .order('criado_em', { ascending: false }),
        supabase
          .from('convidados')
          .select('*')
          .eq('evento_id', eventoId)
          .order('nome', { ascending: true }),
        supabase
          .from('mesas')
          .select('*')
          .eq('evento_id', eventoId)
          .order('nome', { ascending: true }),
        supabase
          .from('cardapio_itens')
          .select('*')
          .eq('evento_id', eventoId)
          .order('criado_em', { ascending: true }),
        supabase
          .from('cronograma')
          .select('*')
          .eq('evento_id', eventoId)
          .order('ordem', { ascending: true })
          .order('horario', { ascending: true }),
        supabase
          .from('cotas_gravata')
          .select('*')
          .eq('evento_id', eventoId)
          .order('valor', { ascending: true }),
        supabase
          .from('contribuicoes_gravata')
          .select('*')
          .eq('evento_id', eventoId)
          .order('criado_em', { ascending: false }),
        supabase
          .from('pedidos_musica')
          .select('*')
          .eq('evento_id', eventoId)
          .order('votos', { ascending: false }),
        supabase
          .from('quiz_perguntas')
          .select('*')
          .eq('evento_id', eventoId)
          .order('ordem', { ascending: true }),
        supabase
          .from('quiz_respostas')
          .select('*')
          .eq('evento_id', eventoId)
          .order('criado_em', { ascending: false }),
        supabase
          .from('cofre_memorias')
          .select('*')
          .eq('evento_id', eventoId)
          .order('criado_em', { ascending: false }),
        supabase
          .from('fornecedores')
          .select('*')
          .eq('evento_id', eventoId)
          .order('nome', { ascending: true }),
        supabase
          .from('tarefas_casal')
          .select('*')
          .eq('evento_id', eventoId)
          .order('concluida', { ascending: true }),
        supabase
          .from('pagamentos')
          .select('*')
          .eq('evento_id', eventoId)
          .order('criado_em', { ascending: false }),
        supabase
          .from('equipe_dia')
          .select('*')
          .eq('evento_id', eventoId)
          .order('horario_chegada', { ascending: true }),
      ]);

      const loadedCartoes = (cartoesRes.data ?? []) as Cartao[];
      setCartoes(loadedCartoes);

      if (loadedCartoes.length > 0) {
        const cardIds = loadedCartoes.map((c) => c.id);
        const cmRes = await supabase
          .from('cartoes_missoes')
          .select('*')
          .in('cartao_id', cardIds)
          .order('ordem', { ascending: true });
        setCartaoMissoes((cmRes.data ?? []) as CartaoMissao[]);
      } else {
        setCartaoMissoes([]);
      }

      setEnvios((enviosRes.data ?? []) as Envio[]);
      setConvidados((guestsRes.data ?? []) as Convidado[]);
      setMesas((mesasRes.data ?? []) as Mesa[]);
      setCardapio((cardapioRes.data ?? []) as CardapioItem[]);
      setCronograma((cronogramaRes.data ?? []) as CronogramaItem[]);
      setCotas((cotasRes.data ?? []) as CotaGravata[]);
      setContribuicoes((contribRes.data ?? []) as ContribuicaoGravata[]);
      setPedidosMusica((musicasRes.data ?? []) as PedidoMusica[]);
      setQuizPerguntas((quizQRes.data ?? []) as QuizPergunta[]);
      setQuizRespostas((quizRRes.data ?? []) as QuizResposta[]);
      setMemorias((memoriasRes.data ?? []) as CofreMemoria[]);
      setFornecedores((fornecedoresRes.data ?? []) as Fornecedor[]);
      setTarefas((tarefasRes.data ?? []) as TarefaCasal[]);
      setPagamentos((pagamentosRes.data ?? []) as PagamentoParcela[]);
      setEquipeDia((equipeRes.data ?? []) as EquipeDiaMembro[]);
    } catch (err) {
      console.error('Erro ao carregar dados do evento:', err);
    } finally {
      setEventLoading(false);
    }
  }, []);

  useEffect(() => {
    loadScopeContext();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        setAuthUserEmail(null);
      }
    });
    return () => subscription.unsubscribe();
  }, [loadScopeContext]);

  const selectedEvento = useMemo(
    () =>
      selectedEventoId
        ? eventos.find((e) => e.id === selectedEventoId) ?? null
        : null,
    [eventos, selectedEventoId]
  );

  // Aplica tema de cores dinâmico do evento aberto (ou Rosa Editorial no escritório)
  const inEventWorkspace = Boolean(selectedEvento);
  useEventTheme(inEventWorkspace && selectedEvento ? selectedEvento.tema_cor : 'rosa');

  useEffect(() => {
    if (selectedEvento?.id) {
      loadSelectedEventData(selectedEvento.id);
    }
  }, [selectedEvento?.id, loadSelectedEventData]);

  const activeEventConfig = useMemo(
    () => mergeConfigWithEvento(config, selectedEvento),
    [config, selectedEvento]
  );

  const refreshActiveScope = useCallback(async () => {
    await loadScopeContext();
    if (selectedEvento?.id) {
      await loadSelectedEventData(selectedEvento.id);
    }
  }, [loadScopeContext, loadSelectedEventData, selectedEvento?.id]);

  const ranking = useMemo(
    () => computeLiveRanking(cartoes, envios, quizRespostas),
    [cartoes, envios, quizRespostas]
  );

  const currentAssistant = useMemo(
    () =>
      role === 'assistente' && assistantId
        ? assistentes.find((a) => a.id === assistantId && a.ativo) ?? null
        : null,
    [role, assistantId, assistentes]
  );

  async function handleEmailAuth(e: FormEvent) {
    e.preventDefault();
    const email = emailInput.trim();
    const password = passwordInput;
    if (!email || !password) {
      setAuthError('Preencha e-mail e senha para continuar.');
      return;
    }

    setAuthError('');
    setAuthSuccessMsg('');
    setAuthLoading(true);
    try {
      if (isSignUpMode) {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) {
          setAuthError(translateAuthError(error.message));
          return;
        }
        if (data.user && data.session) {
          await ensureAssessoriaPerfil(
            data.user.id,
            email,
            nomeAssessoriaInput.trim()
          );
          sessionStorage.setItem(ADMIN_ROLE_KEY, 'cerimonialista');
          sessionStorage.setItem(ADMIN_OWNER_ID_KEY, data.user.id);
          sessionStorage.removeItem(ADMIN_ASSISTANT_ID_KEY);
          sessionStorage.removeItem(ADMIN_SELECTED_EVENT_KEY);
          setAuthUserEmail(data.user.email || email);
          setRole('cerimonialista');
          setOwnerId(data.user.id);
          setSelectedEventoId(null);
          setOfficeTab('eventos');
          await loadScopeContext();
        } else {
          setAuthSuccessMsg(
            'Conta criada! Verifique seu e-mail para confirmar e depois faça login.'
          );
          setIsSignUpMode(false);
        }
        return;
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error || !data.user) {
        setAuthError(translateAuthError(error?.message || 'Erro de login.'));
        return;
      }

      sessionStorage.setItem(ADMIN_ROLE_KEY, 'cerimonialista');
      sessionStorage.setItem(ADMIN_OWNER_ID_KEY, data.user.id);
      sessionStorage.removeItem(ADMIN_ASSISTANT_ID_KEY);
      sessionStorage.removeItem(ADMIN_SELECTED_EVENT_KEY);
      setAuthUserEmail(data.user.email || email);
      setRole('cerimonialista');
      setOwnerId(data.user.id);
      setAssistantId(null);
      setSelectedEventoId(null);
      setOfficeTab('eventos');
      setPasswordInput('');
      await loadScopeContext();
    } catch (err) {
      setAuthError(
        err instanceof Error ? translateAuthError(err.message) : 'Erro ao autenticar.'
      );
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleAssistantPinLogin(e: FormEvent) {
    e.preventDefault();
    const entered = pinInput.trim();
    if (!entered) return;
    setPinError('');

    const { data } = await supabase
      .from('assistentes')
      .select('*')
      .eq('ativo', true)
      .eq('pin', entered)
      .limit(1)
      .maybeSingle();

    if (!data) {
      setPinError(
        'PIN de assistente não encontrado. Caso seja noivo(a), utilize o Portal dos Noivos.'
      );
      return;
    }

    const matchedAssistant = data as Assistente;
    const bossOwnerId = matchedAssistant.owner_id || null;
    sessionStorage.setItem(ADMIN_ROLE_KEY, 'assistente');
    sessionStorage.setItem(ADMIN_ASSISTANT_ID_KEY, matchedAssistant.id);
    if (bossOwnerId) sessionStorage.setItem(ADMIN_OWNER_ID_KEY, bossOwnerId);
    sessionStorage.removeItem(ADMIN_SELECTED_EVENT_KEY);

    setRole('assistente');
    setAssistantId(matchedAssistant.id);
    setOwnerId(bossOwnerId);
    setSelectedEventoId(null);
    setOfficeTab('eventos');
    setPinInput('');
    await loadScopeContext();
  }

  async function handleLogout() {
    await supabase.auth.signOut().catch(console.error);
    sessionStorage.removeItem(ADMIN_ROLE_KEY);
    sessionStorage.removeItem(ADMIN_OWNER_ID_KEY);
    sessionStorage.removeItem(ADMIN_ASSISTANT_ID_KEY);
    sessionStorage.removeItem(ADMIN_SELECTED_EVENT_KEY);
    setAuthUserEmail(null);
    setRole(null);
    setOwnerId(null);
    setAssistantId(null);
    setSelectedEventoId(null);
    setPerfil(null);
    setEventos([]);
    setLeads([]);
    setModelos([]);
    setAssistentes([]);
    setOfficeTab('eventos');
    setEventTab('overview');
  }

  function handleOpenEvento(ev: Evento) {
    sessionStorage.setItem(ADMIN_SELECTED_EVENT_KEY, ev.id);
    setSelectedEventoId(ev.id);
    setEventTab('overview');
  }

  function handleBackToOffice() {
    if (role === 'noivos') return;
    sessionStorage.removeItem(ADMIN_SELECTED_EVENT_KEY);
    setSelectedEventoId(null);
    setOfficeTab('eventos');
  }

  const isAssessoriaMode = role === 'cerimonialista' || role === 'assistente';

  const assistantPermissions: PermissionModuleKey[] = useMemo(() => {
    if (role !== 'assistente') return [];
    return currentAssistant?.permissoes ?? [];
  }, [role, currentAssistant]);

  const visibleOfficeItems = useMemo(() => {
    if (!isAssessoriaMode) return [];
    return OFFICE_ITEMS.filter((item) => {
      if (role === 'cerimonialista') return true;
      if (item.masterOnly) return false;
      if (!item.permKey) return true;
      return assistantPermissions.includes(item.permKey);
    });
  }, [isAssessoriaMode, role, assistantPermissions]);

  const visibleEventGroups = useMemo(() => {
    if (!selectedEvento) return [];
    const flags = selectedEvento.modulos_ativos;

    return EVENT_SIDEBAR_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        // Contrato & Tarefas é EXCLUSIVO da Assessoria / Cerimonialista (nunca para Noivos!)
        if (item.assessoriaOnly && role === 'noivos') {
          return false;
        }
        if (item.moduleFlag) {
          const primaryOn = flags[item.moduleFlag];
          const altOn = item.alternateModuleFlag
            ? flags[item.alternateModuleFlag]
            : false;
          if (!primaryOn && !altOn) return false;
        }
        if (role === 'assistente') {
          return assistantPermissions.includes(item.permKey);
        }
        return true;
      }),
    })).filter((g) => g.items.length > 0);
  }, [selectedEvento, role, assistantPermissions]);

  const flatEventItems = useMemo(
    () => visibleEventGroups.flatMap((g) => g.items),
    [visibleEventGroups]
  );

  const safeEventTab: EventAdminTab | null = useMemo(() => {
    if (flatEventItems.length === 0) return null;
    if (flatEventItems.some((i) => i.id === eventTab)) return eventTab;
    return flatEventItems[0].id;
  }, [flatEventItems, eventTab]);

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center px-6 text-center">
        <Loader2 className="h-7 w-7 animate-spin text-olive" />
        <p className="font-editorial mt-3 text-xl italic text-warmgray">
          Carregando painel...
        </p>
      </div>
    );
  }

  // TELA DE LOGIN DA ÁREA DA CERIMONIALISTA (/admin)
  if (!role) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center px-5 py-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md rounded-3xl border border-hairline bg-card p-7 shadow-editorial sm:p-8"
        >
          <div className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-olive-soft text-olive">
              <Lock className="h-5 w-5" />
            </div>

            <p className="micro-label">ÁREA DA CERIMONIALISTA</p>
            <h1 className="font-editorial mt-1.5 text-3xl font-medium italic text-ink">
              {isSignUpMode ? 'Criar Conta Assessoria' : 'Painel da Assessoria'}
            </h1>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-1.5 rounded-2xl border border-hairline bg-paper p-1">
            <button
              type="button"
              onClick={() => {
                setLoginTab('assessoria');
                setPinError('');
              }}
              className={`rounded-xl py-2.5 text-xs font-semibold transition ${
                loginTab === 'assessoria'
                  ? 'bg-white text-olive shadow-sm'
                  : 'text-warmgray hover:text-ink'
              }`}
            >
              E-mail e Senha
            </button>
            <button
              type="button"
              onClick={() => {
                setLoginTab('assistente');
                setAuthError('');
              }}
              className={`rounded-xl py-2.5 text-xs font-semibold transition ${
                loginTab === 'assistente'
                  ? 'bg-white text-olive shadow-sm'
                  : 'text-warmgray hover:text-ink'
              }`}
            >
              Assistente (PIN)
            </button>
          </div>

          {loginTab === 'assessoria' ? (
            <form onSubmit={handleEmailAuth} className="mt-5 space-y-3.5">
              {isSignUpMode && (
                <div>
                  <label className="micro-label block">Nome da sua Assessoria</label>
                  <input
                    type="text"
                    required
                    value={nomeAssessoriaInput}
                    onChange={(e) => setNomeAssessoriaInput(e.target.value)}
                    placeholder="Ex.: Atelier dos Sonhos Eventos"
                    className="mt-1 w-full rounded-2xl border border-hairline bg-paper/70 px-4 py-3 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="micro-label block">E-mail</label>
                <div className="relative mt-1">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-warmgray" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={emailInput}
                    onChange={(e) => {
                      setEmailInput(e.target.value);
                      if (authError) setAuthError('');
                    }}
                    placeholder="contato@suaassessoria.com.br"
                    className="w-full rounded-2xl border border-hairline bg-paper/70 py-3 pl-10 pr-4 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="micro-label block">Senha</label>
                <div className="relative mt-1">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-warmgray" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete={isSignUpMode ? 'new-password' : 'current-password'}
                    value={passwordInput}
                    onChange={(e) => {
                      setPasswordInput(e.target.value);
                      if (authError) setAuthError('');
                    }}
                    placeholder="Sua senha"
                    className="w-full rounded-2xl border border-hairline bg-paper/70 py-3 pl-10 pr-11 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-warmgray hover:text-ink"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {authError && (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {authError}
                </p>
              )}

              {authSuccessMsg && (
                <p className="rounded-xl bg-olive-soft px-3 py-2 text-xs font-medium text-olive">
                  {authSuccessMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-olive px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-white transition hover:bg-olive-hover disabled:opacity-60"
              >
                {authLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {isSignUpMode ? 'Criar Conta Grátis' : 'Entrar no Painel'}
              </button>

              <p className="text-center text-xs text-warmgray">
                {isSignUpMode ? 'Já tem conta?' : 'Nova assessoria?'}{' '}
                <button
                  type="button"
                  onClick={() => {
                    setIsSignUpMode((v) => !v);
                    setAuthError('');
                    setAuthSuccessMsg('');
                  }}
                  className="font-semibold text-olive underline"
                >
                  {isSignUpMode ? 'Fazer login' : 'Cadastrar nova conta'}
                </button>
              </p>
            </form>
          ) : (
            <form onSubmit={handleAssistantPinLogin} className="mt-5 space-y-3.5">
              <p className="text-center text-xs leading-relaxed text-warmgray">
                Digite o <strong>PIN pessoal de Assistente</strong> fornecido pela sua
                cerimonialista.
              </p>
              <input
                type="password"
                inputMode="numeric"
                autoFocus
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value);
                  if (pinError) setPinError('');
                }}
                placeholder="PIN do Assistente"
                className="w-full rounded-2xl border border-hairline bg-paper/70 px-4 py-3.5 text-center text-base font-semibold tracking-[0.28em] text-ink placeholder:text-xs placeholder:font-normal placeholder:tracking-normal placeholder:text-warmgray/75 focus:border-olive focus:bg-white focus:outline-none"
              />
              {pinError && (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-center text-xs font-medium text-red-700">
                  {pinError}
                </p>
              )}
              <button
                type="submit"
                className="w-full rounded-2xl bg-olive px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-white transition hover:bg-olive-hover"
              >
                Entrar como Assistente
              </button>
            </form>
          )}

          <div className="mt-6 space-y-2 border-t border-hairline pt-4 text-center">
            <Link
              to="/noivos"
              className="block text-xs font-semibold text-olive hover:underline"
            >
              É noivo(a)? Acesse o Portal dos Noivos →
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs text-warmgray hover:text-ink"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Voltar à página inicial
            </Link>
          </div>
        </motion.div>
      </div>
    );
  }

  const brandName =
    role === 'noivos'
      ? 'Portal do Casamento'
      : perfil?.nome_assessoria || config.nome_assessoria || 'Minha Assessoria';
  const brandLogo = role === 'noivos' ? '' : perfil?.logo_url || '';

  const roleBadgeLabel =
    role === 'noivos'
      ? 'Painel dos Noivos'
      : role === 'assistente'
        ? currentAssistant?.nome || 'Assistente'
        : authUserEmail
          ? authUserEmail
          : 'Assessoria Master';

  const renderSidebarContent = (onSelectItem?: () => void) => (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-5">
        <div className="border-b border-hairline pb-4">
          {brandLogo && (
            <img
              src={brandLogo}
              alt={brandName}
              className="mb-2 h-10 w-auto object-contain"
            />
          )}
          <p className="micro-label truncate">{brandName}</p>
          <p className="font-editorial mt-0.5 text-2xl font-medium italic text-ink">
            {inEventWorkspace && selectedEvento
              ? selectedEvento.nomes_noivos
              : 'Escritório'}
          </p>
          <span className="mt-1.5 inline-block max-w-full truncate rounded-full bg-olive-soft px-2.5 py-0.5 text-[10px] font-semibold text-olive">
            {roleBadgeLabel}
          </span>

          {inEventWorkspace && isAssessoriaMode && (
            <button
              type="button"
              onClick={() => {
                handleBackToOffice();
                onSelectItem?.();
              }}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-olive/35 bg-paper px-3 py-2 text-xs font-semibold text-olive transition hover:bg-olive hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Voltar para Meus Eventos
            </button>
          )}
        </div>

        {/* Navegação do Escritório (Apenas Assessoria/Assistente) */}
        {!inEventWorkspace && isAssessoriaMode && (
          <div className="space-y-1">
            <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-warmgray">
              GESTÃO DA ASSESSORIA
            </p>
            {visibleOfficeItems.map((item) => {
              const Icon = item.icon;
              const active = officeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setOfficeTab(item.id);
                    onSelectItem?.();
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition ${
                    active
                      ? 'bg-olive text-white shadow-sm'
                      : 'text-ink/85 hover:bg-olive-soft/60 hover:text-ink'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Navegação do Evento */}
        {inEventWorkspace && (
          <div className="space-y-5">
            {visibleEventGroups.map((group) => (
              <div key={group.title}>
                <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-warmgray">
                  {group.title}
                </p>
                <div className="space-y-1">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = safeEventTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setEventTab(item.id);
                          onSelectItem?.();
                        }}
                        className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold transition ${
                          active
                            ? 'bg-olive text-white shadow-sm'
                            : 'text-ink/85 hover:bg-olive-soft/60 hover:text-ink'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-6 border-t border-hairline pt-3">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-hairline bg-paper px-3 py-2 text-xs font-medium text-warmgray transition hover:border-red-200 hover:text-red-700"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sair do Painel
        </button>
      </div>
    </div>
  );

  const activeHeaderTitle = inEventWorkspace
    ? flatEventItems.find((i) => i.id === safeEventTab)?.label ||
      selectedEvento?.nomes_noivos ||
      'Evento'
    : visibleOfficeItems.find((i) => i.id === officeTab)?.label || 'Assessoria';

  const safeOwnerId = ownerId || selectedEvento?.owner_id || '';

  return (
    <div className="flex min-h-[100dvh] bg-paper">
      {selectedEvento && editingOpenEventoModal && (
        <EventWizardModal
          isOpen={editingOpenEventoModal}
          ownerId={safeOwnerId}
          editingEvento={selectedEvento}
          existingEventos={eventos}
          assistentes={assistentes}
          pinAssessoria={config.pin_assessoria || '9999'}
          onClose={() => setEditingOpenEventoModal(false)}
          onSaved={async () => {
            await loadScopeContext();
          }}
        />
      )}

      {/* Sidebar Desktop */}
      <aside className="no-print hidden w-64 shrink-0 border-r border-hairline bg-card lg:block">
        <div className="sticky top-0 max-h-[100dvh] overflow-y-auto">
          {renderSidebarContent()}
        </div>
      </aside>

      {/* Drawer Mobile */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="no-print fixed inset-0 z-50 flex bg-ink/50 backdrop-blur-[2px] lg:hidden"
            onClick={(e) => {
              if (e.target === e.currentTarget) setMobileDrawerOpen(false);
            }}
          >
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              className="h-full w-72 overflow-y-auto border-r border-hairline bg-card shadow-editorial-lg"
            >
              <div className="flex justify-end px-4 pt-3">
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="rounded-full p-1 text-warmgray hover:bg-paper"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {renderSidebarContent(() => setMobileDrawerOpen(false))}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Área Principal */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 border-b border-hairline bg-card/90 backdrop-blur-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Abrir menu"
                className="inline-flex items-center justify-center rounded-xl border border-hairline bg-paper p-2 text-ink lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>

              {inEventWorkspace && isAssessoriaMode && (
                <button
                  type="button"
                  onClick={handleBackToOffice}
                  className="inline-flex items-center gap-1 rounded-full border border-olive/35 bg-olive-soft px-3 py-1.5 text-xs font-semibold text-olive transition hover:bg-olive hover:text-white"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Meus Eventos</span>
                </button>
              )}

              <div>
                <p className="micro-label hidden sm:block">
                  {inEventWorkspace && selectedEvento
                    ? `${selectedEvento.nomes_noivos} · /e/${selectedEvento.slug}`
                    : brandName}
                </p>
                <h1 className="font-editorial text-xl font-medium italic text-ink sm:text-2xl">
                  {activeHeaderTitle}
                </h1>
              </div>
            </div>

            {inEventWorkspace && selectedEvento ? (
              <div className="flex flex-wrap items-center gap-2">
                {isAssessoriaMode && (
                  <button
                    type="button"
                    onClick={() => setEditingOpenEventoModal(true)}
                    className="inline-flex items-center gap-1 rounded-full border border-hairline bg-paper px-3 py-1.5 text-xs font-semibold text-olive hover:border-olive/50"
                  >
                    <Settings2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Módulos</span>
                  </button>
                )}

                <Link
                  to={buildEventUrl(selectedEvento.slug, '')}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-hairline bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:border-olive/40"
                >
                  <ArrowLeft className="h-3.5 w-3.5 rotate-180 text-olive" />
                  <span className="hidden sm:inline">Site do Evento</span>
                </Link>

                {selectedEvento.modulos_ativos.missoes_album && (
                  <Link
                    to={buildEventUrl(selectedEvento.slug, '/album')}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-hairline bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:border-olive/40"
                  >
                    <Images className="h-3.5 w-3.5 text-olive" />
                    <span className="hidden sm:inline">Álbum</span>
                  </Link>
                )}

                {selectedEvento.modulos_ativos.convidados_mesas && (
                  <Link
                    to={buildEventUrl(selectedEvento.slug, '/recepcao')}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-hairline bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:border-olive/40"
                  >
                    <UserCheck className="h-3.5 w-3.5 text-olive" />
                    <span className="hidden sm:inline">Recepção</span>
                  </Link>
                )}

                {selectedEvento.modulos_ativos.missoes_album && (
                  <Link
                    to={buildEventUrl(selectedEvento.slug, '/telao')}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-olive/35 bg-olive-soft px-3 py-1.5 text-xs font-semibold text-olive hover:bg-olive hover:text-white"
                  >
                    <Monitor className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Telão</span>
                  </Link>
                )}

                <Link
                  to={buildEventUrl(selectedEvento.slug, '/resumo')}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-hairline bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:border-olive/40"
                >
                  <Sparkles className="h-3.5 w-3.5 text-olive" />
                  <span className="hidden sm:inline">Resumo</span>
                </Link>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={
                    perfil?.slug_orcamento
                      ? `/orcamento/${perfil.slug_orcamento}`
                      : '/orcamento'
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-hairline bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:border-olive/40"
                >
                  <Kanban className="h-3.5 w-3.5 text-olive" />
                  <span className="hidden sm:inline">Link Orçamento</span>
                </Link>
              </div>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
          {/* CONTEÚDO DO ESCRITÓRIO DA ASSESSORIA */}
          {!inEventWorkspace && isAssessoriaMode && safeOwnerId && (
            <>
              {officeTab === 'eventos' && (
                <AdminEventsTab
                  ownerId={safeOwnerId}
                  eventos={eventos}
                  assistentes={assistentes}
                  pinAssessoria={config.pin_assessoria || '9999'}
                  onOpenEvento={handleOpenEvento}
                  onRefresh={loadScopeContext}
                />
              )}

              {officeTab === 'crm' && (
                <AdminCrmTab
                  ownerId={safeOwnerId}
                  slugOrcamento={perfil?.slug_orcamento}
                  leads={leads}
                  onRefresh={loadScopeContext}
                />
              )}

              {officeTab === 'modelos' && (
                <AdminTemplatesTab
                  ownerId={safeOwnerId}
                  modelos={modelos}
                  eventos={eventos}
                  onRefresh={refreshActiveScope}
                />
              )}

              {officeTab === 'assistentes' && role === 'cerimonialista' && (
                <AdminAssistantsTab
                  ownerId={safeOwnerId}
                  perfil={perfil}
                  config={config}
                  eventos={eventos}
                  assistentes={assistentes}
                  onPerfilSaved={(updated) => setPerfil(updated)}
                  onConfigSaved={(updated) => setConfig(updated)}
                  onRefresh={loadScopeContext}
                />
              )}
            </>
          )}

          {/* CONTEÚDO DO EVENTO ABERTO (ISOLADO POR evento_id) */}
          {inEventWorkspace && selectedEvento && (
            <>
              {eventLoading ? (
                <div className="flex flex-col items-center justify-center py-20 text-center">
                  <Loader2 className="h-7 w-7 animate-spin text-olive" />
                  <p className="font-editorial mt-3 text-xl italic text-warmgray">
                    Carregando dados de {selectedEvento.nomes_noivos}...
                  </p>
                </div>
              ) : (
                <>
                  {safeEventTab === 'overview' && (
                    <AdminOverviewTab
                      role={role}
                      evento={selectedEvento}
                      config={activeEventConfig}
                      cartoes={cartoes}
                      missoes={missoes}
                      envios={envios}
                      convidados={convidados}
                      mesas={mesas}
                      cronograma={cronograma}
                      fornecedores={fornecedores}
                      pagamentos={pagamentos}
                      ranking={ranking}
                      onConfigSaved={(updated) => setConfig(updated)}
                      onEventoSaved={async () => {
                        await loadScopeContext();
                      }}
                      onOpenEventSettings={
                        isAssessoriaMode
                          ? () => setEditingOpenEventoModal(true)
                          : undefined
                      }
                    />
                  )}

                  {safeEventTab === 'guests' && (
                    <AdminGuestsTab
                      eventoId={selectedEvento.id}
                      eventoSlug={selectedEvento.slug}
                      nomesNoivos={selectedEvento.nomes_noivos}
                      convidados={convidados}
                      mesas={mesas}
                      onRefresh={refreshActiveScope}
                    />
                  )}

                  {safeEventTab === 'cards' && (
                    <AdminCardsTab
                      eventoId={selectedEvento.id}
                      eventoSlug={selectedEvento.slug}
                      config={activeEventConfig}
                      cartoes={cartoes}
                      cartaoMissoes={cartaoMissoes}
                      missoes={missoes}
                      envios={envios}
                      convidados={convidados}
                      designStyle={designStyle}
                      onChangeDesignStyle={setDesignStyle}
                      onRefresh={refreshActiveScope}
                    />
                  )}

                  {safeEventTab === 'missions' && (
                    <AdminMissionsTab
                      missoes={missoes}
                      onRefresh={loadScopeContext}
                    />
                  )}

                  {safeEventTab === 'moderation' && (
                    <AdminModerationTab
                      envios={envios}
                      onRefresh={refreshActiveScope}
                    />
                  )}

                  {safeEventTab === 'cardapio' && (
                    <AdminCardapioTab
                      eventoId={selectedEvento.id}
                      items={cardapio}
                      onRefresh={refreshActiveScope}
                    />
                  )}

                  {safeEventTab === 'guide' && (
                    <AdminGuideTab
                      eventoId={selectedEvento.id}
                      config={activeEventConfig}
                      cronograma={cronograma}
                      onConfigSaved={(updated) => setConfig(updated)}
                      onRefresh={refreshActiveScope}
                    />
                  )}

                  {safeEventTab === 'fun' && (
                    <AdminFunTab
                      role={role}
                      eventoId={selectedEvento.id}
                      eventoSlug={selectedEvento.slug}
                      config={activeEventConfig}
                      cotas={cotas}
                      contribuicoes={contribuicoes}
                      pedidosMusica={pedidosMusica}
                      onConfigSaved={(updated) => setConfig(updated)}
                      onRefresh={refreshActiveScope}
                    />
                  )}

                  {safeEventTab === 'quiz' && (
                    <AdminQuizCofreTab
                      role={role}
                      eventoId={selectedEvento.id}
                      perguntas={quizPerguntas}
                      respostas={quizRespostas}
                      memorias={memorias}
                      onRefresh={refreshActiveScope}
                    />
                  )}

                  {safeEventTab === 'financeiro' && (
                    <AdminFinanceiroTab
                      eventoId={selectedEvento.id}
                      config={activeEventConfig}
                      fornecedores={fornecedores}
                      pagamentos={pagamentos}
                      onConfigSaved={(updated) => setConfig(updated)}
                      onRefresh={refreshActiveScope}
                    />
                  )}

                  {safeEventTab === 'contrato' && role !== 'noivos' && (
                    <AdminContractTasksTab
                      eventoId={selectedEvento.id}
                      config={activeEventConfig}
                      tarefas={tarefas}
                      onConfigSaved={(updated) => setConfig(updated)}
                      onRefresh={refreshActiveScope}
                    />
                  )}

                  {safeEventTab === 'equipe_dia' && (
                    <AdminTeamDayTab
                      eventoId={selectedEvento.id}
                      equipe={equipeDia}
                      onRefresh={refreshActiveScope}
                    />
                  )}
                </>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
