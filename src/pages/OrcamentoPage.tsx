import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Check, Heart, Loader2, Send } from 'lucide-react';
import type { PerfilAssessoria } from '../types/database';
import { useEventTheme } from '../lib/eventThemes';
import { supabase } from '../lib/supabase';

const EVENT_TYPES = [
  'Casamento',
  '15 Anos',
  'Bodas',
  'Aniversário',
  'Corporativo',
  'Outro',
];

export function OrcamentoPage() {
  useEventTheme('rosa');
  const { slugAssessoria } = useParams<{ slugAssessoria?: string }>();
  const [perfil, setPerfil] = useState<PerfilAssessoria | null>(null);
  const [nomeCliente, setNomeCliente] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [tipoEvento, setTipoEvento] = useState('Casamento');
  const [dataPrevista, setDataPrevista] = useState('');
  const [qtdConvidados, setQtdConvidados] = useState(130);
  const [orcamentoEstimado, setOrcamentoEstimado] = useState<string>('');
  const [observacoes, setObservacoes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    async function loadPerfil() {
      let query = supabase.from('perfis_assessoria').select('*');
      if (slugAssessoria?.trim()) {
        query = query.ilike('slug_orcamento', slugAssessoria.trim());
      } else {
        query = query.order('criado_em', { ascending: true });
      }
      const { data } = await query.limit(1).maybeSingle();
      if (data) {
        setPerfil(data as PerfilAssessoria);
      }
    }
    loadPerfil().catch(console.error);
  }, [slugAssessoria]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!nomeCliente.trim() || !whatsapp.trim()) {
      setErrorMsg('Preencha seu nome e WhatsApp para entrarmos em contato.');
      return;
    }

    setErrorMsg('');
    setSubmitting(true);
    try {
      const { error } = await supabase.from('leads_orcamento').insert({
        nome_cliente: nomeCliente.trim(),
        whatsapp: whatsapp.trim(),
        email: email.trim(),
        tipo_evento: tipoEvento,
        data_prevista: dataPrevista.trim(),
        qtd_convidados: Number(qtdConvidados) || 100,
        orcamento_estimado: Number(orcamentoEstimado) || 0,
        etapa: 'novo',
        observacoes: observacoes.trim(),
        owner_id: perfil?.user_id ?? null,
      });
      if (error) throw new Error(error.message);
      setSubmitted(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Não foi possível enviar sua solicitação.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-[100dvh] px-5 py-8 sm:py-12">
      <div className="mx-auto max-w-lg">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-card px-3.5 py-1.5 text-xs font-medium text-warmgray hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Início
        </Link>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-5 rounded-3xl border border-hairline bg-card p-6 shadow-editorial sm:p-8"
        >
          <div className="text-center">
            {perfil?.logo_url ? (
              <img
                src={perfil.logo_url}
                alt={perfil.nome_assessoria || 'Assessoria'}
                className="mx-auto mb-3 h-14 w-auto object-contain"
              />
            ) : (
              <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-olive-soft text-olive">
                <Heart className="h-5 w-5" />
              </div>
            )}

            <p className="micro-label">
              {perfil?.nome_assessoria || 'ASSESSORIA & CERIMONIAL'}
            </p>
            <h1 className="font-editorial mt-2 text-4xl font-medium italic text-ink">
              Solicite seu Orçamento
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-warmgray">
              Conte um pouco sobre o seu sonho e nossa equipe entrará em contato
              pelo WhatsApp com uma proposta personalizada.
            </p>
          </div>

          {submitted ? (
            <div className="mt-7 rounded-2xl border border-olive/30 bg-olive-soft/70 p-6 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-olive text-white">
                <Check className="h-6 w-6" />
              </div>
              <h2 className="font-editorial mt-3 text-3xl font-medium italic text-ink">
                Solicitação Recebida!
              </h2>
              <p className="mt-2 text-sm text-warmgray">
                Obrigado, <strong>{nomeCliente}</strong>! Recebemos os detalhes do seu{' '}
                {tipoEvento.toLowerCase()} e responderemos em breve.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setNomeCliente('');
                  setWhatsapp('');
                  setEmail('');
                  setObservacoes('');
                }}
                className="mt-5 rounded-xl border border-hairline bg-white px-4 py-2 text-xs font-semibold text-ink"
              >
                Enviar outra solicitação
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="micro-label block">Seu Nome / Nome do Casal</label>
                <input
                  type="text"
                  required
                  value={nomeCliente}
                  onChange={(e) => setNomeCliente(e.target.value)}
                  placeholder="Ex.: Ana & Pedro"
                  className="mt-1.5 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="micro-label block">WhatsApp *</label>
                  <input
                    type="tel"
                    required
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="(11) 99999-9999"
                    className="mt-1.5 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="micro-label block">E-mail</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="seu@email.com"
                    className="mt-1.5 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <div>
                  <label className="micro-label block">Tipo de Evento</label>
                  <select
                    value={tipoEvento}
                    onChange={(e) => setTipoEvento(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-hairline bg-paper/60 px-3 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
                  >
                    {EVENT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="micro-label block">Data Prevista</label>
                  <input
                    type="text"
                    value={dataPrevista}
                    onChange={(e) => setDataPrevista(e.target.value)}
                    placeholder="Novembro/2027"
                    className="mt-1.5 w-full rounded-xl border border-hairline bg-paper/60 px-3 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="micro-label block">Convidados Est.</label>
                  <input
                    type="number"
                    min={10}
                    max={2000}
                    value={qtdConvidados}
                    onChange={(e) => setQtdConvidados(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-xl border border-hairline bg-paper/60 px-3 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="micro-label block">
                  Investimento Estimado (R$ - opcional)
                </label>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={orcamentoEstimado}
                  onChange={(e) => setOrcamentoEstimado(e.target.value)}
                  placeholder="Ex.: 80000"
                  className="mt-1.5 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="micro-label block">
                  Conte mais sobre o evento
                </label>
                <textarea
                  rows={3}
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  placeholder="Local desejado, estilo, prioridades..."
                  className="mt-1.5 w-full rounded-xl border border-hairline bg-paper/60 p-3 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
                />
              </div>

              {errorMsg && (
                <p className="rounded-xl bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-olive px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-olive-hover disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                Solicitar Orçamento Grátis
              </button>
            </form>
          )}
        </motion.div>
      </div>
    </div>
  );
}
