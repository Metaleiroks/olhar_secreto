import { useState, type FormEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles } from 'lucide-react';

interface GuestNameModalProps {
  isOpen: boolean;
  numeroAgente: number;
  initialName?: string;
  onSave: (nome: string) => Promise<void>;
  onClose?: () => void;
  allowClose?: boolean;
}

export function GuestNameModal({
  isOpen,
  numeroAgente,
  initialName = '',
  onSave,
  onClose,
  allowClose = false,
}: GuestNameModalProps) {
  const [nome, setNome] = useState(initialName);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = nome.trim();
    if (trimmed.length < 2) {
      setError('Digite seu nome ou apelido (mínimo 2 letras).');
      return;
    }

    setError('');
    setSaving(true);
    try {
      await onSave(trimmed);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Não foi possível salvar seu nome.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-5 backdrop-blur-[3px]"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ type: 'spring', duration: 0.45, bounce: 0.2 }}
            className="w-full max-w-sm rounded-3xl border border-hairline bg-card p-7 text-center shadow-editorial-lg"
          >
            <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-olive-soft text-olive">
              <Sparkles className="h-5 w-5" strokeWidth={1.6} />
            </div>

            <p className="micro-label">IDENTIFICAÇÃO SECRETA</p>

            <h2 className="font-editorial mt-2 text-2xl font-medium leading-snug text-ink">
              Bem-vindo, <span className="italic">Agente Nº {numeroAgente}!</span>
            </h2>

            <p className="mt-2 text-sm leading-relaxed text-warmgray">
              Como devemos te chamar no ranking ao vivo do casamento?
            </p>

            <form onSubmit={handleSubmit} className="mt-5 space-y-3 text-left">
              <div>
                <input
                  type="text"
                  autoFocus
                  maxLength={40}
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex.: Tia Cláudia, Pedro, Mariana..."
                  className="w-full rounded-xl border border-hairline bg-paper/70 px-4 py-3 text-center text-sm font-medium text-ink placeholder:text-warmgray/60 focus:border-olive focus:bg-white focus:outline-none"
                />
                {error && <p className="mt-1.5 text-center text-xs text-red-700">{error}</p>}
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-xl bg-olive px-4 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-olive-hover disabled:opacity-60"
              >
                {saving ? 'Salvando...' : 'Aceitar Missão'}
              </button>

              {allowClose && onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-1.5 text-center text-xs text-warmgray hover:text-ink"
                >
                  Cancelar
                </button>
              )}
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
