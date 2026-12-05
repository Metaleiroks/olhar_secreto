import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Heart, KeyRound, Loader2 } from 'lucide-react';
import { useEventTheme } from '../lib/eventThemes';
import { supabase } from '../lib/supabase';

const ADMIN_ROLE_KEY = 'missao_casamento_admin_role';
const ADMIN_ASSISTANT_ID_KEY = 'missao_casamento_assistant_id';
const ADMIN_SELECTED_EVENT_KEY = 'missao_casamento_selected_evento_id';

export function NoivosLoginPage() {
  useEventTheme('rosa');
  const navigate = useNavigate();

  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const entered = pin.trim();
    if (!entered) {
      setErrorMsg('Digite o PIN exclusivo do seu evento.');
      return;
    }

    setErrorMsg('');
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('eventos')
        .select('id, slug, nomes_noivos')
        .eq('pin_noivos', entered)
        .limit(1)
        .maybeSingle();

      if (error) {
        throw new Error(error.message);
      }

      if (!data) {
        setErrorMsg(
          'PIN não encontrado. Confira o código fornecido pela sua cerimonialista.'
        );
        return;
      }

      // Garante isolamento total do casal no /admin
      sessionStorage.setItem(ADMIN_ROLE_KEY, 'noivos');
      sessionStorage.removeItem(ADMIN_ASSISTANT_ID_KEY);
      sessionStorage.setItem(ADMIN_SELECTED_EVENT_KEY, String(data.id));
      navigate('/admin');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Não foi possível validar o PIN.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-paper px-5 py-10">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-sm rounded-3xl border border-hairline bg-card p-8 text-center shadow-editorial"
      >
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-olive-soft text-olive">
          <Heart className="h-5 w-5 fill-olive/20" />
        </div>

        <p className="micro-label">PORTAL EXCLUSIVO DO CASAL</p>
        <h1 className="font-editorial mt-2 text-4xl font-medium italic text-ink">
          Acesso dos Noivos
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-warmgray">
          Digite o PIN exclusivo enviado pela sua assessoria para gerenciar o seu
          evento, convidados, missões e álbum.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-3.5">
          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-warmgray" />
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              maxLength={12}
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              placeholder="PIN dos Noivos"
              className="w-full rounded-2xl border border-hairline bg-paper/70 py-3.5 pl-10 pr-4 text-center text-base font-semibold tracking-[0.28em] text-ink placeholder:text-xs placeholder:font-normal placeholder:tracking-normal placeholder:text-warmgray/75 focus:border-olive focus:bg-white focus:outline-none"
            />
          </div>

          {errorMsg && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-olive px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-white transition hover:bg-olive-hover disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Entrar no Meu Evento
          </button>
        </form>

        <Link
          to="/"
          className="mt-6 inline-flex items-center gap-1.5 text-xs text-warmgray hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Voltar para a página inicial
        </Link>
      </motion.div>
    </div>
  );
}
