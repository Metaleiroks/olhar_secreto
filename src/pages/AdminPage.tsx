import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Images,
  LayoutDashboard,
  ListChecks,
  Loader2,
  Lock,
  LogOut,
  Monitor,
  Printer,
  ShieldAlert,
} from 'lucide-react';
import type {
  CardDesignStyle,
  Cartao,
  CartaoMissao,
  ConfiguracaoCasamento,
  Envio,
  Missao,
} from '../types/database';
import { DEFAULT_CONFIG, fetchWeddingConfig, supabase } from '../lib/supabase';
import { computeLiveRanking } from '../lib/ranking';
import { AdminOverviewTab } from '../components/admin/AdminOverviewTab';
import { AdminMissionsTab } from '../components/admin/AdminMissionsTab';
import { AdminCardsTab } from '../components/admin/AdminCardsTab';
import { AdminModerationTab } from '../components/admin/AdminModerationTab';

type AdminTab = 'overview' | 'missions' | 'cards' | 'moderation';

const ADMIN_SESSION_KEY = 'missao_casamento_admin_ok';

export function AdminPage() {
  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState<ConfiguracaoCasamento>(DEFAULT_CONFIG);
  const [isUnlocked, setIsUnlocked] = useState(
    () => sessionStorage.getItem(ADMIN_SESSION_KEY) === '1'
  );
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [designStyle, setDesignStyle] = useState<CardDesignStyle>('botanico');

  const [missoes, setMissoes] = useState<Missao[]>([]);
  const [cartoes, setCartoes] = useState<Cartao[]>([]);
  const [cartaoMissoes, setCartaoMissoes] = useState<CartaoMissao[]>([]);
  const [envios, setEnvios] = useState<Envio[]>([]);

  const loadAllData = useCallback(async () => {
    try {
      const [cfg, missoesRes, cartoesRes, cmRes, enviosRes] = await Promise.all([
        fetchWeddingConfig(),
        supabase.from('missoes').select('*').order('criado_em', { ascending: false }),
        supabase
          .from('cartoes')
          .select('*')
          .order('numero_agente', { ascending: true }),
        supabase
          .from('cartoes_missoes')
          .select('*')
          .order('ordem', { ascending: true }),
        supabase
          .from('envios')
          .select('*')
          .order('criado_em', { ascending: false }),
      ]);

      setConfig(cfg);
      setMissoes((missoesRes.data ?? []) as Missao[]);
      setCartoes((cartoesRes.data ?? []) as Cartao[]);
      setCartaoMissoes((cmRes.data ?? []) as CartaoMissao[]);
      setEnvios((enviosRes.data ?? []) as Envio[]);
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
    () => computeLiveRanking(cartoes, envios),
    [cartoes, envios]
  );

  function handlePinSubmit(e: FormEvent) {
    e.preventDefault();
    const expectedPin = (config.pin_admin || '1234').trim();
    if (pinInput.trim() === expectedPin) {
      sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
      setIsUnlocked(true);
      setPinError('');
      setPinInput('');
    } else {
      setPinError('PIN incorreto. Tente novamente.');
    }
  }

  function handleLogout() {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
    setIsUnlocked(false);
  }

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center px-6 text-center">
        <Loader2 className="h-7 w-7 animate-spin text-olive" />
        <p className="font-editorial mt-3 text-xl italic text-warmgray">
          Carregando painel dos noivos...
        </p>
      </div>
    );
  }

  if (!isUnlocked) {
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
            Painel dos Noivos
          </h1>
          <p className="mt-2 text-sm text-warmgray">
            Digite o PIN administrativo para gerenciar missões, cartões e fotos.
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
              placeholder="PIN (padrão: 1234)"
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

  const tabs: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Visão Geral & Config', icon: LayoutDashboard },
    { id: 'missions', label: 'Banco de Missões', icon: ListChecks },
    { id: 'cards', label: 'Cartões & Impressão', icon: Printer },
    { id: 'moderation', label: 'Moderação do Álbum', icon: ShieldAlert },
  ];

  return (
    <div className="min-h-[100dvh] pb-16">
      {/* Cabeçalho oculto no modo @media print */}
      <header className="no-print border-b border-hairline bg-card/90 backdrop-blur-sm">
        <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="micro-label">PAINEL ADMINISTRATIVO</p>
              <h1 className="font-editorial text-2xl font-medium italic text-ink sm:text-3xl">
                {config.nomes_noivos}
              </h1>
            </div>

            <div className="flex items-center gap-2">
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-paper px-3.5 py-1.5 text-xs font-medium text-ink transition hover:border-olive/40"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Início
              </Link>
              <Link
                to="/album"
                className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-paper px-3.5 py-1.5 text-xs font-medium text-ink transition hover:border-olive/40"
              >
                <Images className="h-3.5 w-3.5 text-olive" />
                Ver Álbum
              </Link>
              <Link
                to="/telao"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-olive/35 bg-olive-soft px-3.5 py-1.5 text-xs font-semibold text-olive transition hover:bg-olive hover:text-white"
              >
                <Monitor className="h-3.5 w-3.5" />
                Modo Telão
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                title="Bloquear painel"
                className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white px-3.5 py-1.5 text-xs font-medium text-warmgray transition hover:border-red-200 hover:text-red-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sair
              </button>
            </div>
          </div>

          {/* Navegação por abas */}
          <nav className="mt-4 flex gap-2 overflow-x-auto pb-1">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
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
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
        {activeTab === 'overview' && (
          <AdminOverviewTab
            config={config}
            cartoes={cartoes}
            missoes={missoes}
            envios={envios}
            ranking={ranking}
            onConfigSaved={(updated) => setConfig(updated)}
          />
        )}

        {activeTab === 'missions' && (
          <AdminMissionsTab missoes={missoes} onRefresh={loadAllData} />
        )}

        {activeTab === 'cards' && (
          <AdminCardsTab
            config={config}
            cartoes={cartoes}
            cartaoMissoes={cartaoMissoes}
            missoes={missoes}
            envios={envios}
            designStyle={designStyle}
            onChangeDesignStyle={setDesignStyle}
            onRefresh={loadAllData}
          />
        )}

        {activeTab === 'moderation' && (
          <AdminModerationTab envios={envios} onRefresh={loadAllData} />
        )}
      </main>
    </div>
  );
}
