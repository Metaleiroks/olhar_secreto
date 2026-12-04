import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Armchair,
  ArrowRight,
  Camera,
  Clock,
  Gift,
  Heart,
  HeartHandshake,
  HelpCircle,
  Images,
  Lock,
  Music,
  QrCode,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { DEFAULT_CONFIG, fetchWeddingConfig, supabase } from '../lib/supabase';
import type { ConfiguracaoCasamento } from '../types/database';
import { WifiCard } from '../components/WifiCard';

export function HomePage() {
  const navigate = useNavigate();
  const [config, setConfig] = useState<ConfiguracaoCasamento>(DEFAULT_CONFIG);
  const [codigo, setCodigo] = useState('');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchWeddingConfig().then(setConfig).catch(console.error);
  }, []);

  async function handleEnterCode(e: FormEvent) {
    e.preventDefault();
    const normalized = codigo.trim().toUpperCase();
    if (!normalized) {
      setError('Digite o código impresso no seu cartão.');
      return;
    }

    setError('');
    setChecking(true);

    try {
      const { data, error: queryError } = await supabase
        .from('cartoes')
        .select('codigo')
        .ilike('codigo', normalized)
        .limit(1)
        .maybeSingle();

      if (queryError) {
        throw new Error('Erro ao verificar código. Tente novamente.');
      }

      if (!data) {
        setError('Código não encontrado. Confira as letras no seu cartão.');
        return;
      }

      navigate(`/m/${data.codigo}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Não foi possível validar o código.'
      );
    } finally {
      setChecking(false);
    }
  }

  // Renderiza "&" em itálico editorial caso exista nos nomes dos noivos
  const renderNames = (names: string) => {
    if (!names.includes('&')) return names;
    const parts = names.split('&');
    return (
      <>
        {parts[0].trim()}{' '}
        <span className="italic text-olive">&amp;</span>{' '}
        {parts.slice(1).join('&').trim()}
      </>
    );
  };

  return (
    <div className="flex min-h-[100dvh] flex-col justify-between px-5 py-8 sm:py-12">
      <motion.main
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="mx-auto w-full max-w-md"
      >
        {/* Cartão principal de boas-vindas */}
        <section className="relative overflow-hidden rounded-3xl border border-hairline bg-card px-6 pb-8 pt-9 text-center shadow-editorial sm:px-9">
          {/* Ornamento botânico sutil */}
          <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-full border border-hairline bg-paper text-olive">
            <Heart className="h-4 w-4 fill-olive/15" strokeWidth={1.6} />
          </div>

          <p className="micro-label">
            JOGO DO CONVIDADO ESPIÃO · SAFÁRI FOTOGRÁFICO
          </p>

          <h1 className="font-editorial mt-3 text-4xl font-medium leading-[1.12] text-ink sm:text-5xl">
            {renderNames(config.nomes_noivos)}
          </h1>

          {config.data_casamento && (
            <p className="font-editorial mt-2 text-lg italic text-warmgray">
              {config.data_casamento}
            </p>
          )}

          <div className="mx-auto my-5 h-px w-16 bg-hairline" />

          <p className="text-sm leading-relaxed text-warmgray">
            Escaneie o QR Code do seu cartão de papel ou digite o código secreto abaixo
            para acessar suas missões fotográficas — sem aplicativo e sem cadastro.
          </p>

          {/* Campo manual para digitar código */}
          <form onSubmit={handleEnterCode} className="mt-6 space-y-3">
            <div className="relative">
              <input
                type="text"
                value={codigo}
                onChange={(e) => {
                  setCodigo(e.target.value.toUpperCase());
                  if (error) setError('');
                }}
                placeholder="Digite o código do cartão (ex.: A8K2M9)"
                maxLength={16}
                autoCapitalize="characters"
                autoCorrect="off"
                className="w-full rounded-2xl border border-hairline bg-paper/70 px-4 py-3.5 text-center text-sm font-semibold uppercase tracking-[0.16em] text-ink placeholder:text-xs placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-warmgray/75 focus:border-olive focus:bg-white focus:outline-none"
              />
            </div>

            {error && (
              <p className="text-xs font-medium text-red-700">{error}</p>
            )}

            <button
              type="submit"
              disabled={checking}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-olive px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-white transition hover:bg-olive-hover disabled:opacity-60"
            >
              {checking ? 'Localizando cartão...' : 'Entrar na Missão'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {/* Botão para Álbum Coletivo */}
          {config.permitir_album_convidados ? (
            <div className="mt-4">
              <Link
                to="/album"
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-hairline bg-paper/50 px-5 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-ink transition hover:border-olive/45 hover:bg-white"
              >
                <Images className="h-4 w-4 text-olive" />
                Abrir Álbum Coletivo
              </Link>
            </div>
          ) : (
            <p className="mt-4 text-xs italic text-warmgray">
              O álbum coletivo será liberado pelos noivos após a festa.
            </p>
          )}
        </section>

        {/* Mini guia editorial em 3 passos */}
        <section className="mt-5 grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded-2xl border border-hairline bg-card/85 px-2.5 py-4 shadow-sm">
            <QrCode className="mx-auto h-4 w-4 text-olive" strokeWidth={1.7} />
            <p className="font-editorial mt-1.5 text-lg font-medium text-olive">01</p>
            <p className="mt-0.5 text-[11px] leading-snug text-warmgray">
              Leia o QR Code do cartão
            </p>
          </div>
          <div className="rounded-2xl border border-hairline bg-card/85 px-2.5 py-4 shadow-sm">
            <Camera className="mx-auto h-4 w-4 text-olive" strokeWidth={1.7} />
            <p className="font-editorial mt-1.5 text-lg font-medium text-olive">02</p>
            <p className="mt-0.5 text-[11px] leading-snug text-warmgray">
              Capture as 5 cenas secretas
            </p>
          </div>
          <div className="rounded-2xl border border-hairline bg-card/85 px-2.5 py-4 shadow-sm">
            <Sparkles className="mx-auto h-4 w-4 text-olive" strokeWidth={1.7} />
            <p className="font-editorial mt-1.5 text-lg font-medium text-olive">03</p>
            <p className="mt-0.5 text-[11px] leading-snug text-warmgray">
              Suba no ranking ao vivo
            </p>
          </div>
        </section>

        {/* Atalhos do Hub do Casamento */}
        <section className="mt-5 rounded-3xl border border-hairline bg-card/90 p-4 shadow-editorial">
          <p className="micro-label text-center">HUB DOS CONVIDADOS</p>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Link
              to="/cardapio"
              className="flex items-center gap-2 rounded-2xl border border-hairline bg-paper/60 px-3 py-2.5 text-xs font-medium text-ink transition hover:border-olive/45 hover:bg-white"
            >
              <UtensilsCrossed className="h-4 w-4 shrink-0 text-olive" />
              Cardápio
            </Link>
            <Link
              to="/guia"
              className="flex items-center gap-2 rounded-2xl border border-hairline bg-paper/60 px-3 py-2.5 text-xs font-medium text-ink transition hover:border-olive/45 hover:bg-white"
            >
              <Clock className="h-4 w-4 shrink-0 text-olive" />
              Guia &amp; Horários
            </Link>
            <Link
              to="/gravata"
              className="flex items-center gap-2 rounded-2xl border border-hairline bg-paper/60 px-3 py-2.5 text-xs font-medium text-ink transition hover:border-olive/45 hover:bg-white"
            >
              <Gift className="h-4 w-4 shrink-0 text-olive" />
              Operação Gravata
            </Link>
            <Link
              to="/musica"
              className="flex items-center gap-2 rounded-2xl border border-hairline bg-paper/60 px-3 py-2.5 text-xs font-medium text-ink transition hover:border-olive/45 hover:bg-white"
            >
              <Music className="h-4 w-4 shrink-0 text-olive" />
              Pedir ao DJ
            </Link>
            <Link
              to="/recados"
              className="flex items-center gap-2 rounded-2xl border border-hairline bg-paper/60 px-3 py-2.5 text-xs font-medium text-ink transition hover:border-olive/45 hover:bg-white"
            >
              <HeartHandshake className="h-4 w-4 shrink-0 text-olive" />
              Recados &amp; Áudio
            </Link>
            <Link
              to="/quiz"
              className="flex items-center gap-2 rounded-2xl border border-hairline bg-paper/60 px-3 py-2.5 text-xs font-medium text-ink transition hover:border-olive/45 hover:bg-white"
            >
              <HelpCircle className="h-4 w-4 shrink-0 text-olive" />
              Quiz do Casal
            </Link>
            <Link
              to="/mesas"
              className="col-span-2 flex items-center justify-center gap-2 rounded-2xl border border-hairline bg-paper/60 px-3 py-2.5 text-xs font-medium text-ink transition hover:border-olive/45 hover:bg-white sm:col-span-3"
            >
              <Armchair className="h-4 w-4 shrink-0 text-olive" />
              Encontrar minha Mesa
            </Link>
          </div>
        </section>

        <div className="mt-5">
          <WifiCard config={config} />
        </div>
      </motion.main>

      {/* Rodapé discreto com cadeado para /admin */}
      <footer className="mx-auto mt-10 flex w-full max-w-md items-center justify-between border-t border-hairline/80 pt-4 text-xs text-warmgray">
        <span className="font-editorial italic text-sm">
          Missão Casamento
        </span>
        <Link
          to="/admin"
          title="Área dos Noivos"
          aria-label="Acessar Painel dos Noivos"
          className="inline-flex items-center gap-1.5 rounded-full p-2 text-warmgray/75 transition hover:bg-card hover:text-olive"
        >
          <Lock className="h-3.5 w-3.5" />
          <span className="text-[10px] uppercase tracking-[0.15em]">Noivos</span>
        </Link>
      </footer>
    </div>
  );
}
