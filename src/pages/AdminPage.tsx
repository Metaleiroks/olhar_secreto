import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  CalendarClock,
  CreditCard,
  FileText,
  Gift,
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
  Menu,
  Monitor,
  Printer,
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
  Fornecedor,
  LeadOrcamento,
  Mesa,
  Missao,
  ModeloEvento,
  PagamentoParcela,
  PedidoMusica,
  PermissionModuleKey,
  QuizPergunta,
  QuizResposta,
  TarefaCasal,
} from '../types/database';
import { DEFAULT_CONFIG, fetchWeddingConfig, supabase } from '../lib/supabase';
import { computeLiveRanking } from '../lib/ranking';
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

type AdminTab =
  | 'overview'
  | 'guests'
  | 'cards'
  | 'missions'
  | 'moderation'
  | 'cardapio'
  | 'guide'
  | 'fun'
  | 'quiz'
  | 'crm'
  | 'financeiro'
  | 'contrato'
  | 'equipe_dia'
  | 'modelos'
  | 'assistentes';

interface SidebarNavItem {
  id: AdminTab;
  permKey: PermissionModuleKey;
  label: string;
  icon: typeof LayoutDashboard;
}

interface SidebarGroup {
  title: string;
  items: SidebarNavItem[];
}

const SIDEBAR_GROUPS: SidebarGroup[] = [
  {
    title: 'Evento & Convidados',
    items: [
      { id: 'overview', permKey: 'visao_geral', label: 'Visão Geral & Estatísticas', icon: LayoutDashboard },
      { id: 'guests', permKey: 'convidados', label: 'Convidados & Mesas', icon: Users },
      { id: 'cards', permKey: 'cartoes', label: 'Cartões & Impressão', icon: Printer },
      { id: 'missions', permKey: 'missoes', label: 'Banco de Missões', icon: ListChecks },
      { id: 'moderation', permKey: 'moderacao', label: 'Moderação do Álbum', icon: ShieldAlert },
    ],
  },
  {
    title: 'Experiência da Festa',
    items: [
      { id: 'cardapio', permKey: 'cardapio', label: 'Cardápio', icon: UtensilsCrossed },
      { id: 'guide', permKey: 'guia', label: 'Guia & Cronograma', icon: CalendarClock },
      { id: 'fun', permKey: 'fun', label: 'Gravata Pix & DJ', icon: Gift },
      { id: 'quiz', permKey: 'quiz', label: 'Quiz & Cofre', icon: HelpCircle },
    ],
  },
  {
    title: 'Gestão Cerimonialista',
    items: [
      { id: 'crm', permKey: 'crm', label: 'Funil & Orçamentos', icon: Kanban },
      { id: 'financeiro', permKey: 'financeiro', label: 'Fornecedores & Financeiro', icon: CreditCard },
      { id: 'contrato', permKey: 'contrato', label: 'Contrato & Tarefas', icon: FileText },
      { id: 'equipe_dia', permKey: 'equipe_dia', label: 'Equipe do Dia', icon: UserCheck },
      { id: 'modelos', permKey: 'modelos', label: 'Modelos de Evento', icon: Layers },
      { id: 'assistentes', permKey: 'assistentes', label: 'Assistentes & Permissões', icon: KeyRound },
    ],
  },
];

const ADMIN_ROLE_KEY = 'missao_casamento_admin_role';
const ADMIN_ASSISTANT_ID_KEY = 'missao_casamento_assistant_id';

export function AdminPage() {
  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState<ConfiguracaoCasamento>(DEFAULT_CONFIG);
  const [role, setRole] = useState<AdminRole | null>(() => {
    const saved = sessionStorage.getItem(ADMIN_ROLE_KEY);
    return saved === 'noivos' ||
      saved === 'cerimonialista' ||
      saved === 'recepcao' ||
      saved === 'dj' ||
      saved === 'assistente'
      ? saved
      : null;
  });
  const [assistantId, setAssistantId] = useState<string | null>(() =>
    sessionStorage.getItem(ADMIN_ASSISTANT_ID_KEY)
  );
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [designStyle, setDesignStyle] = useState<CardDesignStyle>('botanico');

  const [missoes, setMissoes] = useState<Missao[]>([]);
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
  const [leads, setLeads] = useState<LeadOrcamento[]>([]);
  const [pagamentos, setPagamentos] = useState<PagamentoParcela[]>([]);
  const [equipeDia, setEquipeDia] = useState<EquipeDiaMembro[]>([]);
  const [modelos, setModelos] = useState<ModeloEvento[]>([]);
  const [assistentes, setAssistentes] = useState<Assistente[]>([]);

  const loadAllData = useCallback(async () => {
    try {
      const [
        cfg,
        missoesRes,
        cartoesRes,
        cmRes,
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
        leadsRes,
        pagamentosRes,
        equipeRes,
        modelosRes,
        assistentesRes,
      ] = await Promise.all([
        fetchWeddingConfig(),
        supabase.from('missoes').select('*').order('criado_em', { ascending: false }),
        supabase.from('cartoes').select('*').order('numero_agente', { ascending: true }),
        supabase.from('cartoes_missoes').select('*').order('ordem', { ascending: true }),
        supabase.from('envios').select('*').order('criado_em', { ascending: false }),
        supabase.from('convidados').select('*').order('nome', { ascending: true }),
        supabase.from('mesas').select('*').order('nome', { ascending: true }),
        supabase.from('cardapio_itens').select('*').order('criado_em', { ascending: true }),
        supabase
          .from('cronograma')
          .select('*')
          .order('ordem', { ascending: true })
          .order('horario', { ascending: true }),
        supabase.from('cotas_gravata').select('*').order('valor', { ascending: true }),
        supabase
          .from('contribuicoes_gravata')
          .select('*')
          .order('criado_em', { ascending: false }),
        supabase.from('pedidos_musica').select('*').order('votos', { ascending: false }),
        supabase.from('quiz_perguntas').select('*').order('ordem', { ascending: true }),
        supabase
          .from('quiz_respostas')
          .select('*')
          .order('criado_em', { ascending: false }),
        supabase
          .from('cofre_memorias')
          .select('*')
          .order('criado_em', { ascending: false }),
        supabase.from('fornecedores').select('*').order('nome', { ascending: true }),
        supabase.from('tarefas_casal').select('*').order('concluida', { ascending: true }),
        supabase
          .from('leads_orcamento')
          .select('*')
          .order('criado_em', { ascending: false }),
        supabase.from('pagamentos').select('*').order('criado_em', { ascending: false }),
        supabase.from('equipe_dia').select('*').order('horario_chegada', { ascending: true }),
        supabase.from('modelos_evento').select('*').order('criado_em', { ascending: false }),
        supabase.from('assistentes').select('*').order('nome', { ascending: true }),
      ]);

      setConfig(cfg);
      setMissoes((missoesRes.data ?? []) as Missao[]);
      setCartoes((cartoesRes.data ?? []) as Cartao[]);
      setCartaoMissoes((cmRes.data ?? []) as CartaoMissao[]);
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
      setLeads((leadsRes.data ?? []) as LeadOrcamento[]);
      setPagamentos((pagamentosRes.data ?? []) as PagamentoParcela[]);
      setEquipeDia((equipeRes.data ?? []) as EquipeDiaMembro[]);
      setModelos((modelosRes.data ?? []) as ModeloEvento[]);
      setAssistentes((assistentesRes.data ?? []) as Assistente[]);
    } catch (err) {
      console.error('Erro ao carregar painel:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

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

  function handlePinSubmit(e: FormEvent) {
    e.preventDefault();
    const entered = pinInput.trim();
    const couplePin = (config.pin_admin || '1234').trim();
    const cerimonialPin = (config.pin_cerimonialista || '').trim();
    const recepcaoPin = (config.pin_recepcao || '').trim();
    const djPin = (config.pin_dj || '').trim();

    if (entered === couplePin) {
      sessionStorage.setItem(ADMIN_ROLE_KEY, 'noivos');
      sessionStorage.removeItem(ADMIN_ASSISTANT_ID_KEY);
      setRole('noivos');
      setAssistantId(null);
      setPinError('');
      setPinInput('');
      return;
    }

    if (cerimonialPin && entered === cerimonialPin) {
      sessionStorage.setItem(ADMIN_ROLE_KEY, 'cerimonialista');
      sessionStorage.removeItem(ADMIN_ASSISTANT_ID_KEY);
      setRole('cerimonialista');
      setAssistantId(null);
      setPinError('');
      setPinInput('');
      return;
    }

    const matchedAssistant = assistentes.find(
      (a) => a.ativo && a.pin.trim() === entered
    );
    if (matchedAssistant) {
      sessionStorage.setItem(ADMIN_ROLE_KEY, 'assistente');
      sessionStorage.setItem(ADMIN_ASSISTANT_ID_KEY, matchedAssistant.id);
      setRole('assistente');
      setAssistantId(matchedAssistant.id);
      setPinError('');
      setPinInput('');
      return;
    }

    if (recepcaoPin && entered === recepcaoPin) {
      sessionStorage.setItem(ADMIN_ROLE_KEY, 'recepcao');
      sessionStorage.removeItem(ADMIN_ASSISTANT_ID_KEY);
      setRole('recepcao');
      setAssistantId(null);
      setPinError('');
      setPinInput('');
      return;
    }

    if (djPin && entered === djPin) {
      sessionStorage.setItem(ADMIN_ROLE_KEY, 'dj');
      sessionStorage.removeItem(ADMIN_ASSISTANT_ID_KEY);
      setRole('dj');
      setAssistantId(null);
      setPinError('');
      setPinInput('');
      return;
    }

    setPinError('PIN incorreto. Tente novamente.');
  }

  function handleLogout() {
    sessionStorage.removeItem(ADMIN_ROLE_KEY);
    sessionStorage.removeItem(ADMIN_ASSISTANT_ID_KEY);
    setRole(null);
    setAssistantId(null);
    setActiveTab('overview');
  }

  const rolePermissions: PermissionModuleKey[] = useMemo(() => {
    if (!role || role === 'noivos') return [];
    if (role === 'assistente') {
      return currentAssistant?.permissoes ?? [];
    }
    if (role === 'cerimonialista') {
      return (
        config.permissoes_equipe?.cerimonialista ?? [
          'convidados',
          'cartoes',
          'moderacao',
          'recepcao',
        ]
      );
    }
    if (role === 'recepcao') {
      return config.permissoes_equipe?.recepcao ?? ['recepcao'];
    }
    return config.permissoes_equipe?.dj ?? ['dj'];
  }, [role, currentAssistant, config.permissoes_equipe]);

  const filteredGroups = useMemo(() => {
    if (role === 'noivos') return SIDEBAR_GROUPS;
    return SIDEBAR_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          item.permKey !== 'assistentes' && rolePermissions.includes(item.permKey)
      ),
    })).filter((g) => g.items.length > 0);
  }, [role, rolePermissions]);

  const visibleItems = useMemo(
    () => filteredGroups.flatMap((g) => g.items),
    [filteredGroups]
  );

  const safeActiveTab: AdminTab | null = useMemo(() => {
    if (visibleItems.length === 0) return null;
    if (visibleItems.some((item) => item.id === activeTab)) return activeTab;
    return visibleItems[0].id;
  }, [visibleItems, activeTab]);

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center px-6 text-center">
        <Loader2 className="h-7 w-7 animate-spin text-olive" />
        <p className="font-editorial mt-3 text-xl italic text-warmgray">
          Carregando painel administrativo...
        </p>
      </div>
    );
  }

  if (!role) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center px-5 py-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-sm rounded-3xl border border-hairline bg-card p-8 text-center shadow-editorial"
        >
          {config.logo_url ? (
            <img
              src={config.logo_url}
              alt={config.nome_assessoria || 'Assessoria'}
              className="mx-auto mb-4 h-16 w-auto object-contain"
            />
          ) : (
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-olive-soft text-olive">
              <Lock className="h-5 w-5" />
            </div>
          )}

          <p className="micro-label">
            {config.nome_assessoria || 'ASSESSORIA & CERIMONIAL'}
          </p>
          <h1 className="font-editorial mt-2 text-3xl font-medium italic text-ink">
            {config.nomes_noivos}
          </h1>
          <p className="mt-2 text-sm text-warmgray">
            Digite o PIN dos Noivos, Cerimonialista, Equipe ou do seu perfil de
            Assistente.
          </p>

          <form onSubmit={handlePinSubmit} className="mt-6 space-y-3">
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                if (pinError) setPinError('');
              }}
              placeholder="Digite seu PIN"
              className="w-full rounded-2xl border border-hairline bg-paper/70 px-4 py-3.5 text-center text-base font-semibold tracking-[0.28em] text-ink placeholder:text-xs placeholder:font-normal placeholder:tracking-normal placeholder:text-warmgray/75 focus:border-olive focus:bg-white focus:outline-none"
            />
            {pinError && (
              <p className="text-xs font-medium text-red-700">{pinError}</p>
            )}
            <button
              type="submit"
              className="w-full rounded-2xl bg-olive px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-white transition hover:bg-olive-hover"
            >
              Entrar no Painel
            </button>
          </form>

          <Link
            to="/"
            className="mt-5 inline-flex items-center gap-1.5 text-xs text-warmgray hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar à página inicial
          </Link>
        </motion.div>
      </div>
    );
  }

  const roleBadgeLabel =
    role === 'noivos'
      ? 'Noivos (Total)'
      : role === 'assistente'
        ? currentAssistant?.nome || 'Assistente'
        : role === 'cerimonialista'
          ? 'Cerimonialista'
          : role === 'recepcao'
            ? 'Recepção'
            : 'DJ';

  const renderSidebarNav = (onSelectItem?: () => void) => (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-5">
        <div className="border-b border-hairline pb-4">
          {config.logo_url && (
            <img
              src={config.logo_url}
              alt={config.nome_assessoria || 'Assessoria'}
              className="mb-2 h-10 w-auto object-contain"
            />
          )}
          <p className="micro-label">
            {config.nome_assessoria || 'PAINEL DO EVENTO'}
          </p>
          <p className="font-editorial mt-0.5 text-2xl font-medium italic text-ink">
            {config.nomes_noivos}
          </p>
          <span className="mt-1.5 inline-block rounded-full bg-olive-soft px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-olive">
            {roleBadgeLabel}
          </span>
        </div>

        <div className="space-y-5">
          {filteredGroups.map((group) => (
            <div key={group.title}>
              <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-warmgray">
                {group.title}
              </p>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = safeActiveTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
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

  const activeNavLabel =
    visibleItems.find((i) => i.id === safeActiveTab)?.label || 'Painel';

  return (
    <div className="flex min-h-[100dvh] bg-paper">
      {/* Sidebar Desktop */}
      <aside className="no-print hidden w-64 shrink-0 border-r border-hairline bg-card lg:block">
        <div className="sticky top-0 max-h-[100dvh] overflow-y-auto">
          {renderSidebarNav()}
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
              {renderSidebarNav(() => setMobileDrawerOpen(false))}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Área Principal */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar Compacta */}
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

              <div>
                <p className="micro-label hidden sm:block">
                  {config.nome_assessoria || 'PAINEL ADMINISTRATIVO'}
                </p>
                <h1 className="font-editorial text-xl font-medium italic text-ink sm:text-2xl">
                  {activeNavLabel}
                </h1>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/"
                className="inline-flex items-center gap-1 rounded-full border border-hairline bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:border-olive/40"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Início</span>
              </Link>
              <Link
                to="/album"
                className="inline-flex items-center gap-1 rounded-full border border-hairline bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:border-olive/40"
              >
                <Images className="h-3.5 w-3.5 text-olive" />
                <span className="hidden sm:inline">Álbum</span>
              </Link>
              {(role === 'noivos' || rolePermissions.includes('recepcao')) && (
                <Link
                  to="/recepcao"
                  className="inline-flex items-center gap-1 rounded-full border border-hairline bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:border-olive/40"
                >
                  <UserCheck className="h-3.5 w-3.5 text-olive" />
                  <span className="hidden sm:inline">Recepção</span>
                </Link>
              )}
              <Link
                to="/telao"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-olive/35 bg-olive-soft px-3 py-1.5 text-xs font-semibold text-olive hover:bg-olive hover:text-white"
              >
                <Monitor className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Telão</span>
              </Link>
              <Link
                to="/resumo"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-hairline bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:border-olive/40"
              >
                <Sparkles className="h-3.5 w-3.5 text-olive" />
                <span className="hidden sm:inline">Resumo</span>
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
          {visibleItems.length === 0 && (
            <div className="mx-auto max-w-md rounded-3xl border border-hairline bg-card p-8 text-center shadow-editorial">
              <h2 className="font-editorial text-2xl font-medium italic text-ink">
                Acesso direto ao seu painel dedicado
              </h2>
              <p className="mt-2 text-sm text-warmgray">
                Seu perfil está configurado para operar no painel específico da sua
                função:
              </p>
              <div className="mt-5 flex flex-col gap-2.5">
                {(role === 'recepcao' || rolePermissions.includes('recepcao')) && (
                  <Link
                    to="/recepcao"
                    className="rounded-2xl bg-olive px-5 py-3 text-xs font-semibold uppercase tracking-wider text-white"
                  >
                    Abrir Painel da Recepção (/recepcao)
                  </Link>
                )}
                {(role === 'dj' || rolePermissions.includes('dj')) && (
                  <Link
                    to="/dj"
                    className="rounded-2xl bg-olive px-5 py-3 text-xs font-semibold uppercase tracking-wider text-white"
                  >
                    Abrir Painel do DJ (/dj)
                  </Link>
                )}
              </div>
            </div>
          )}

          {safeActiveTab === 'overview' && (
            <AdminOverviewTab
              role={role}
              config={config}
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
            />
          )}

          {safeActiveTab === 'guests' && (
            <AdminGuestsTab
              nomesNoivos={config.nomes_noivos}
              convidados={convidados}
              mesas={mesas}
              onRefresh={loadAllData}
            />
          )}

          {safeActiveTab === 'cards' && (
            <AdminCardsTab
              config={config}
              cartoes={cartoes}
              cartaoMissoes={cartaoMissoes}
              missoes={missoes}
              envios={envios}
              convidados={convidados}
              designStyle={designStyle}
              onChangeDesignStyle={setDesignStyle}
              onRefresh={loadAllData}
            />
          )}

          {safeActiveTab === 'missions' && (
            <AdminMissionsTab missoes={missoes} onRefresh={loadAllData} />
          )}

          {safeActiveTab === 'moderation' && (
            <AdminModerationTab envios={envios} onRefresh={loadAllData} />
          )}

          {safeActiveTab === 'cardapio' && (
            <AdminCardapioTab items={cardapio} onRefresh={loadAllData} />
          )}

          {safeActiveTab === 'guide' && (
            <AdminGuideTab
              config={config}
              cronograma={cronograma}
              onConfigSaved={(updated) => setConfig(updated)}
              onRefresh={loadAllData}
            />
          )}

          {safeActiveTab === 'fun' && (
            <AdminFunTab
              role={role}
              config={config}
              cotas={cotas}
              contribuicoes={contribuicoes}
              pedidosMusica={pedidosMusica}
              onConfigSaved={(updated) => setConfig(updated)}
              onRefresh={loadAllData}
            />
          )}

          {safeActiveTab === 'quiz' && (
            <AdminQuizCofreTab
              role={role}
              perguntas={quizPerguntas}
              respostas={quizRespostas}
              memorias={memorias}
              onRefresh={loadAllData}
            />
          )}

          {safeActiveTab === 'crm' && (
            <AdminCrmTab leads={leads} onRefresh={loadAllData} />
          )}

          {safeActiveTab === 'financeiro' && (
            <AdminFinanceiroTab
              config={config}
              fornecedores={fornecedores}
              pagamentos={pagamentos}
              onConfigSaved={(updated) => setConfig(updated)}
              onRefresh={loadAllData}
            />
          )}

          {safeActiveTab === 'contrato' && (
            <AdminContractTasksTab
              config={config}
              tarefas={tarefas}
              onConfigSaved={(updated) => setConfig(updated)}
              onRefresh={loadAllData}
            />
          )}

          {safeActiveTab === 'equipe_dia' && (
            <AdminTeamDayTab equipe={equipeDia} onRefresh={loadAllData} />
          )}

          {safeActiveTab === 'modelos' && (
            <AdminTemplatesTab modelos={modelos} onRefresh={loadAllData} />
          )}

          {safeActiveTab === 'assistentes' && role === 'noivos' && (
            <AdminAssistantsTab
              config={config}
              assistentes={assistentes}
              onConfigSaved={(updated) => setConfig(updated)}
              onRefresh={loadAllData}
            />
          )}
        </main>
      </div>
    </div>
  );
}
