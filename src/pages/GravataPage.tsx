import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  Check,
  Copy,
  Gift,
  Heart,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  ConfiguracaoCasamento,
  ContribuicaoGravata,
  CotaGravata,
  Evento,
} from '../types/database';
import {
  DEFAULT_CONFIG,
  formatCurrencyBRL,
  supabase,
} from '../lib/supabase';
import { checkEventAvailability, resolveEventoAndConfig } from '../lib/eventoScope';
import { useEventTheme } from '../lib/eventThemes';
import { GuestBottomNav } from '../components/GuestBottomNav';
import { EventUnavailableScreen } from '../components/EventUnavailableScreen';

export function GravataPage() {
  const { slug } = useParams<{ slug?: string }>();
  const [loading, setLoading] = useState(true);
  const [evento, setEvento] = useState<Evento | null>(null);
  useEventTheme(evento?.tema_cor);
  const [config, setConfig] = useState<ConfiguracaoCasamento>(DEFAULT_CONFIG);
  const [cotas, setCotas] = useState<CotaGravata[]>([]);
  const [contribuicoes, setContribuicoes] = useState<ContribuicaoGravata[]>([]);

  const [selectedCota, setSelectedCota] = useState<CotaGravata | null>(null);
  const [copiedPix, setCopiedPix] = useState(false);
  const [nomeConvidado, setNomeConvidado] = useState('');
  const [recado, setRecado] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const loadData = useCallback(async () => {
    try {
      const { evento: ev, config: cfg } = await resolveEventoAndConfig(slug);
      setEvento(ev);
      setConfig(cfg);

      let cotasQ = supabase
        .from('cotas_gravata')
        .select('*')
        .eq('ativa', true)
        .order('valor', { ascending: true });
      let contribQ = supabase
        .from('contribuicoes_gravata')
        .select('*')
        .order('criado_em', { ascending: false });

      if (ev?.id) {
        cotasQ = cotasQ.eq('evento_id', ev.id);
        contribQ = contribQ.eq('evento_id', ev.id);
      }

      const [cotasRes, contribRes] = await Promise.all([cotasQ, contribQ]);
      setCotas((cotasRes.data ?? []) as CotaGravata[]);
      setContribuicoes((contribRes.data ?? []) as ContribuicaoGravata[]);
    } catch (err) {
      console.error('Erro ao carregar Operação Gravata:', err);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const totalArrecadado = useMemo(
    () =>
      contribuicoes.reduce((acc, item) => acc + (Number(item.valor) || 0), 0),
    [contribuicoes]
  );

  const meta = Number(config.meta_gravata) || 5000;
  const progressPercent = Math.min(
    100,
    meta > 0 ? Math.round((totalArrecadado / meta) * 100) : 0
  );

  async function handleCopyPix() {
    const pix = (config.chave_pix || '').trim();
    if (!pix) return;
    try {
      await navigator.clipboard.writeText(pix);
      setCopiedPix(true);
      window.setTimeout(() => setCopiedPix(false), 3000);
    } catch {
      // Fallback caso clipboard API falhe
      setCopiedPix(false);
    }
  }

  async function handleConfirmContribution(e: FormEvent) {
    e.preventDefault();
    if (!selectedCota) return;
    const cleanName = nomeConvidado.trim();
    if (cleanName.length < 2) {
      setErrorMsg('Informe seu nome para registrarmos seu carinho.');
      return;
    }

    setErrorMsg('');
    setSubmitting(true);
    try {
      const { error } = await supabase.from('contribuicoes_gravata').insert({
        cota_id: selectedCota.id,
        nome_convidado: cleanName,
        valor: Number(selectedCota.valor) || 0,
        recado: recado.trim() || null,
        evento_id: evento?.id ?? null,
      });

      if (error) throw new Error(error.message);

      confetti({
        particleCount: 85,
        spread: 80,
        origin: { y: 0.4 },
        colors: ['#B86B77', '#D99BA5', '#F7E8EB', '#D4AF37', '#2D2628'],
      });

      setSelectedCota(null);
      setNomeConvidado('');
      setRecado('');
      setCopiedPix(false);
      setSuccessMsg(
        `Obrigado, ${cleanName}! Sua cota "${selectedCota.titulo}" foi registrada com muito carinho.`
      );
      await loadData();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Não foi possível registrar sua contribuição.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center px-6 text-center">
        <Loader2 className="h-7 w-7 animate-spin text-olive" />
        <p className="font-editorial mt-3 text-xl italic text-warmgray">
          Preparando a Operação Gravata...
        </p>
        <GuestBottomNav slug={evento?.slug ?? slug} modulos={evento?.modulos_ativos} />
      </div>
    );
  }

  const availability = checkEventAvailability(evento, {
    moduleKey: 'gravata_pix',
    slugProvided: Boolean(slug),
  });
  if (!availability.allowed) {
    return <EventUnavailableScreen evento={evento} availability={availability} />;
  }

  return (
    <div className="min-h-[100dvh] pb-28">
      <div className="mx-auto max-w-2xl px-5 pt-7">
        {/* Cabeçalho */}
        <header className="text-center">
          <p className="micro-label">
            OPERAÇÃO GRAVATA PIX · {config.nomes_noivos.toUpperCase()}
          </p>
          <h1 className="font-editorial mt-2 text-4xl font-medium italic text-ink sm:text-5xl">
            Corte a Gravata
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-warmgray">
            Escolha uma cota divertida para contribuir com a lua de mel dos noivos via
            Pix e deixe seu recado!
          </p>
        </header>

        {/* Barra de progresso da meta */}
        <section className="mt-6 rounded-3xl border border-hairline bg-card p-6 shadow-editorial">
          <div className="flex items-end justify-between gap-2">
            <div>
              <p className="micro-label">META DA LUA DE MEL</p>
              <p className="font-editorial mt-1 text-3xl font-medium text-ink sm:text-4xl">
                {formatCurrencyBRL(totalArrecadado)}
              </p>
            </div>
            <div className="text-right">
              <span className="rounded-full bg-olive-soft px-3 py-1 text-xs font-semibold text-olive">
                {progressPercent}%
              </span>
              <p className="mt-1 text-xs text-warmgray">
                Meta: {formatCurrencyBRL(meta)}
              </p>
            </div>
          </div>

          <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-hairline">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progressPercent}%` }}
              transition={{ duration: 0.6, ease: 'easeOut' }}
              className="h-full rounded-full bg-olive"
            />
          </div>

          <p className="mt-2.5 text-xs text-warmgray">
            {contribuicoes.length}{' '}
            {contribuicoes.length === 1
              ? 'contribuição recebida'
              : 'contribuições recebidas'}
          </p>
        </section>

        {successMsg && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-4 flex items-start justify-between gap-3 rounded-2xl border border-olive/35 bg-olive-soft px-4 py-3 text-xs font-medium text-olive"
          >
            <span className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 shrink-0" />
              {successMsg}
            </span>
            <button type="button" onClick={() => setSuccessMsg('')}>
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        )}

        {/* Grade de Cotas Divertidas */}
        <section className="mt-6">
          <p className="micro-label mb-3">ESCOLHA SUA COTA</p>

          {cotas.length === 0 ? (
            <div className="rounded-3xl border border-hairline bg-card p-8 text-center shadow-editorial">
              <Gift className="mx-auto h-7 w-7 text-olive" strokeWidth={1.6} />
              <p className="font-editorial mt-3 text-2xl italic text-ink">
                Cotas em preparação
              </p>
              <p className="mt-1 text-sm text-warmgray">
                As cotas da Operação Gravata serão disponibilizadas em breve.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {cotas.map((cota) => (
                <motion.button
                  key={cota.id}
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    setSelectedCota(cota);
                    setCopiedPix(false);
                    setErrorMsg('');
                  }}
                  className="flex flex-col justify-between rounded-2xl border border-hairline bg-card p-5 text-left shadow-editorial transition hover:border-olive/50 hover:shadow-editorial-lg"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-2xl">{cota.icone || '🥂'}</span>
                      <span className="rounded-full bg-olive-soft px-3 py-1 text-xs font-semibold text-olive">
                        {formatCurrencyBRL(cota.valor)}
                      </span>
                    </div>
                    <h3 className="font-editorial mt-3 text-xl font-medium text-ink">
                      {cota.titulo}
                    </h3>
                    {cota.descricao && (
                      <p className="mt-1 text-xs leading-relaxed text-warmgray">
                        {cota.descricao}
                      </p>
                    )}
                  </div>

                  <span className="mt-4 text-[10px] font-semibold uppercase tracking-[0.16em] text-olive">
                    PRESENTEAR VIA PIX →
                  </span>
                </motion.button>
              ))}
            </div>
          )}
        </section>

        {/* Últimas contribuições / recados */}
        {contribuicoes.length > 0 && (
          <section className="mt-7 rounded-3xl border border-hairline bg-card p-6 shadow-editorial">
            <div className="flex items-center justify-between border-b border-hairline pb-3">
              <div>
                <p className="micro-label">MURAL DA GRAVATA</p>
                <h2 className="font-editorial mt-0.5 text-2xl font-medium italic text-ink">
                  Carinho dos Convidados
                </h2>
              </div>
              <Heart className="h-4 w-4 fill-olive text-olive" />
            </div>

            <ul className="mt-3 divide-y divide-hairline/70">
              {contribuicoes.slice(0, 12).map((item) => (
                <li key={item.id} className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-ink">
                      {item.nome_convidado}
                    </span>
                    <span className="text-xs font-semibold text-olive">
                      {formatCurrencyBRL(item.valor)}
                    </span>
                  </div>
                  {item.recado && (
                    <p className="mt-1 text-xs italic text-warmgray">
                      “{item.recado}”
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {/* Modal Pix + Recado */}
      <AnimatePresence>
        {selectedCota && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 backdrop-blur-[2px] sm:items-center sm:p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget && !submitting) setSelectedCota(null);
            }}
          >
            <motion.div
              initial={{ y: '100%', opacity: 0.7 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0 }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              className="w-full max-w-md rounded-t-3xl border border-hairline bg-card px-6 pb-7 pt-5 shadow-editorial-lg sm:rounded-3xl"
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-hairline sm:hidden" />

              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="micro-label">CONTRIBUIÇÃO VIA PIX</p>
                  <h3 className="font-editorial mt-1 text-2xl font-medium italic text-ink">
                    {selectedCota.icone || '🥂'} {selectedCota.titulo}
                  </h3>
                  <p className="mt-0.5 text-sm font-semibold text-olive">
                    {formatCurrencyBRL(selectedCota.valor)}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setSelectedCota(null)}
                  className="rounded-full p-1.5 text-warmgray hover:bg-paper"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Bloco Chave Pix */}
              <div className="mt-4 rounded-2xl border border-hairline bg-paper/75 p-4">
                <p className="micro-label">DADOS DO PIX</p>
                {config.nome_titular_pix && (
                  <p className="mt-1 text-xs text-warmgray">
                    Favorecido:{' '}
                    <strong className="text-ink">{config.nome_titular_pix}</strong>
                  </p>
                )}

                {config.chave_pix?.trim() ? (
                  <>
                    <p className="mt-1.5 break-all rounded-xl border border-hairline bg-white px-3 py-2 font-mono text-xs font-semibold text-ink">
                      {config.chave_pix}
                    </p>
                    <button
                      type="button"
                      onClick={handleCopyPix}
                      className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-olive"
                    >
                      {copiedPix ? (
                        <>
                          <Check className="h-4 w-4" />
                          Chave Pix copiada!
                        </>
                      ) : (
                        <>
                          <Copy className="h-4 w-4" />
                          Copiar Chave Pix
                        </>
                      )}
                    </button>
                  </>
                ) : (
                  <p className="mt-1.5 text-xs text-amber-800">
                    Os noivos ainda não cadastraram a Chave Pix no painel.
                  </p>
                )}
              </div>

              <form onSubmit={handleConfirmContribution} className="mt-4 space-y-3">
                <div>
                  <label className="micro-label block">Seu nome</label>
                  <input
                    type="text"
                    required
                    maxLength={50}
                    value={nomeConvidado}
                    onChange={(e) => setNomeConvidado(e.target.value)}
                    placeholder="Ex.: Tio Marcos e Tia Ana"
                    className="mt-1 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="micro-label block">
                    Recado para os noivos (opcional)
                  </label>
                  <input
                    type="text"
                    maxLength={140}
                    value={recado}
                    onChange={(e) => setRecado(e.target.value)}
                    placeholder="Ex.: Aproveitem muito a lua de mel!"
                    className="mt-1 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
                  />
                </div>

                {errorMsg && (
                  <p className="text-xs font-medium text-red-700">{errorMsg}</p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-olive px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-olive-hover disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                  Confirmar Contribuição
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <GuestBottomNav slug={evento?.slug ?? slug} modulos={evento?.modulos_ativos} />
    </div>
  );
}
