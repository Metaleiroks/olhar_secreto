import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  CalendarClock,
  Gift,
  HelpCircle,
  Images,
  KeyRound,
  LayoutDashboard,
  ListChecks,
  Loader2,
  Lock,
  LogOut,
  Monitor,
  Printer,
  ShieldAlert,
  Sparkles,
  UserCheck,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import type {
  AdminRole,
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
  Fornecedor,
  Mesa,
  Missao,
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
import { AdminQuizTab } from '../components/admin/AdminQuizTab';
import { AdminBackofficeTab } from '../components/admin/AdminBackofficeTab';

type AdminTab =
  | 'overview'
  | 'guests'
  | 'missions'
  | 'cards'
  | 'cardapio'
  | 'guide'
  | 'fun'
  | 'quiz'
  | 'moderation'
  | 'backoffice';

const ADMIN_ROLE_KEY = 'missao_casamento_admin_role';

export function AdminPage() {
  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState<ConfiguracaoCasamento>(DEFAULT_CONFIG);
  const [role, setRole] = useState<AdminRole | null>(() => {
    const saved = sessionStorage.getItem(ADMIN_ROLE_KEY);
    return saved === 'noivos' ||
      saved === 'cerimonialista' ||
      saved === 'recepcao' ||
      saved === 'dj'
      ? saved
      : null;
  });
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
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
        supabase
          .from('pedidos_musica')
          .select('*')
          .order('votos', { ascending: false }),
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

  function handlePinSubmit(e: FormEvent) {
    e.preventDefault();
    const entered = pinInput.trim();
    const couplePin = (config.pin_admin || '1234').trim();
    const cerimonialPin = (config.pin_cerimonialista || '').trim();
    const recepcaoPin = (config.pin_recepcao || '').trim();
    const djPin = (config.pin_dj || '').trim();

    let detectedRole: AdminRole | null = null;
    if (entered === couplePin) detectedRole = 'noivos';
    else if (cerimonialPin && entered === cerimonialPin) detectedRole = 'cerimonialista';
    else if (recepcaoPin && entered === recepcaoPin) detectedRole = 'recepcao';
    else if (djPin && entered === djPin) detectedRole = 'dj';

    if (detectedRole) {
      sessionStorage.setItem(ADMIN_ROLE_KEY, detectedRole);
      setRole(detectedRole);
      setPinError('');
      setPinInput('');
    } else {
      setPinError('PIN incorreto. Tente novamente.');
    }
  }

  function handleLogout() {
    sessionStorage.removeItem(ADMIN_ROLE_KEY);
    setRole(null);
    setActiveTab('overview');
  }

  const tabs: {
    id: AdminTab;
    permKey?: PermissionModuleKey;
    label: string;
    icon: typeof LayoutDashboard;
    onlyNoivos?: boolean;
  }[] = useMemo(
    () => [
      {
        id: 'overview',
        permKey: 'visao_geral',
        label: 'Visão Geral & Config',
        icon: LayoutDashboard,
      },
      {
        id: 'guests',
        permKey: 'convidados',
        label: 'Convidados & Mesas',
        icon: Users,
      },
      {
        id: 'missions',
        permKey: 'missoes',
        label: 'Banco de Missões',
        icon: ListChecks,
      },
      {
        id: 'cards',
        permKey: 'cartoes',
        label: 'Cartões & Impressão',
        icon: Printer,
      },
      {
        id: 'cardapio',
        permKey: 'cardapio',
        label: 'Cardápio',
        icon: UtensilsCrossed,
      },
      {
        id: 'guide',
        permKey: 'guia',
        label: 'Guia & Horários',
        icon: CalendarClock,
      },
      {
        id: 'fun',
        permKey: 'fun',
        label: 'Gravata Pix & DJ',
        icon: Gift,
      },
      {
        id: 'quiz',
        permKey: 'quiz',
        label: 'Quiz do Casal',
        icon: HelpCircle,
      },
      {
        id: 'moderation',
        permKey: 'moderacao',
        label: 'Moderação do Álbum',
        icon: ShieldAlert,
      },
      {
        id: 'backoffice',
        label: 'Backoffice',
        icon: KeyRound,
        onlyNoivos: true,
      },
    ],
    []
  );

  const rolePermissions: PermissionModuleKey[] = useMemo(() => {
    if (!role || role === 'noivos') return [];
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
  }, [role, config.permissoes_equipe]);

  const visibleTabs = useMemo(() => {
    if (role === 'noivos') return tabs;
    return tabs.filter(
      (t) => !t.onlyNoivos && t.permKey && rolePermissions.includes(t.permKey)
    );
  }, [tabs, role, rolePermissions]);

  const safeActiveTab: AdminTab | null = useMemo(() => {
    if (visibleTabs.length === 0) return null;
    if (visibleTabs.some((t) => t.id === activeTab)) return activeTab;
    return visibleTabs[0].id;
  }, [visibleTabs, activeTab]);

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
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-olive-soft text-olive">
            <Lock className="h-5 w-5" />
          </div>

          <p className="micro-label">ACESSO RESTRITO</p>
          <h1 className="font-editorial mt-2 text-3xl font-medium italic text-ink">
            Painel do Casamento
          </h1>
          <p className="mt-2 text-sm text-warmgray">
            Digite o PIN dos Noivos ou da sua função na equipe.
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

  const roleLabels: Record<AdminRole, string> = {
    noivos: 'Modo Noivos',
    cerimonialista: 'Modo Cerimonialista',
    recepcao: 'Modo Recepção',
    dj: 'Modo DJ',
  };

  return (
    <div className="min-h-[100dvh] pb-16">
      <header className="no-print border-b border-hairline bg-card/90 backdrop-blur-sm">
        <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <p className="micro-label">PAINEL ADMINISTRATIVO</p>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                    role === 'noivos'
                      ? 'bg-olive-soft text-olive'
                      : 'border border-hairline bg-paper text-warmgray'
                  }`}
                >
                  {roleLabels[role]}
                </span>
              </div>
              <h1 className="font-editorial text-2xl font-medium italic text-ink sm:text-3xl">
                {config.nomes_noivos}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-paper px-3 py-1.5 text-xs font-medium text-ink transition hover:border-olive/40"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Início
              </Link>
              <Link
                to="/album"
                className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-paper px-3 py-1.5 text-xs font-medium text-ink transition hover:border-olive/40"
              >
                <Images className="h-3.5 w-3.5 text-olive" />
                Álbum
              </Link>
              {(role === 'noivos' || rolePermissions.includes('recepcao')) && (
                <Link
                  to="/recepcao"
                  className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-paper px-3 py-1.5 text-xs font-medium text-ink transition hover:border-olive/40"
                >
                  <UserCheck className="h-3.5 w-3.5 text-olive" />
                  Recepção
                </Link>
              )}
              <Link
                to="/telao"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-olive/35 bg-olive-soft px-3 py-1.5 text-xs font-semibold text-olive transition hover:bg-olive hover:text-white"
              >
                <Monitor className="h-3.5 w-3.5" />
                Telão
              </Link>
              <Link
                to="/resumo"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-paper px-3 py-1.5 text-xs font-medium text-ink transition hover:border-olive/40"
              >
                <Sparkles className="h-3.5 w-3.5 text-olive" />
                Resumo
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                title="Bloquear painel"
                className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white px-3 py-1.5 text-xs font-medium text-warmgray transition hover:border-red-200 hover:text-red-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sair
              </button>
            </div>
          </div>

          {visibleTabs.length > 0 && (
            <nav className="mt-4 flex gap-2 overflow-x-auto pb-1">
              {visibleTabs.map((tab) => {
                const Icon = tab.icon;
                const active = safeActiveTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex shrink-0 items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-semibold transition ${
                      active
                        ? 'bg-olive text-white shadow-sm'
                        : 'border border-hairline bg-paper/70 text-warmgray hover:bg-white hover:text-ink'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {tab.label}
                  </button>
                );
              })}
            </nav>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
        {visibleTabs.length === 0 && (
          <div className="mx-auto max-w-md rounded-3xl border border-hairline bg-card p-8 text-center shadow-editorial">
            <h2 className="font-editorial text-2xl font-medium italic text-ink">
              Acesso direto ao seu painel dedicado
            </h2>
            <p className="mt-2 text-sm text-warmgray">
              Seu PIN está configurado para operar no painel exclusivo da sua função:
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
            ranking={ranking}
            onConfigSaved={(updated) => setConfig(updated)}
          />
        )}

        {safeActiveTab === 'guests' && (
          <AdminGuestsTab
            convidados={convidados}
            mesas={mesas}
            onRefresh={loadAllData}
          />
        )}

        {safeActiveTab === 'missions' && (
          <AdminMissionsTab missoes={missoes} onRefresh={loadAllData} />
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
          <AdminQuizTab
            perguntas={quizPerguntas}
            respostas={quizRespostas}
            onRefresh={loadAllData}
          />
        )}

        {safeActiveTab === 'moderation' && (
          <AdminModerationTab envios={envios} onRefresh={loadAllData} />
        )}

        {safeActiveTab === 'backoffice' && role === 'noivos' && (
          <AdminBackofficeTab
            config={config}
            memorias={memorias}
            fornecedores={fornecedores}
            tarefas={tarefas}
            onConfigSaved={(updated) => setConfig(updated)}
            onRefresh={loadAllData}
          />
        )}
      </main>
    </div>
  );
}
