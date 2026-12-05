import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  Check,
  HeartHandshake,
  Loader2,
  Mic,
  RotateCcw,
  Send,
  Square,
  Trash2,
} from 'lucide-react';
import type { ConfiguracaoCasamento, Evento } from '../types/database';
import {
  DEFAULT_CONFIG,
  supabase,
  uploadMediaToBucket,
} from '../lib/supabase';
import { checkEventAvailability, resolveEventoAndConfig } from '../lib/eventoScope';
import { useEventTheme } from '../lib/eventThemes';
import { GuestBottomNav } from '../components/GuestBottomNav';
import { EventUnavailableScreen } from '../components/EventUnavailableScreen';

const MAX_AUDIO_SECONDS = 30;

function pickSupportedAudioMimeType(): string {
  if (typeof window === 'undefined' || !('MediaRecorder' in window)) return '';
  const candidates = [
    'audio/mp4',
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return '';
}

function getAudioExtension(mimeType: string): string {
  if (mimeType.includes('mp4')) return 'm4a';
  if (mimeType.includes('ogg')) return 'ogg';
  return 'webm';
}

export function RecadosPage() {
  const { slug } = useParams<{ slug?: string }>();
  const [loading, setLoading] = useState(true);
  const [evento, setEvento] = useState<Evento | null>(null);
  useEventTheme(evento?.tema_cor);
  const [config, setConfig] = useState<ConfiguracaoCasamento>(DEFAULT_CONFIG);
  const [nomeConvidado, setNomeConvidado] = useState('');
  const [mensagem, setMensagem] = useState('');

  // Estado de gravação de áudio (até 30s)
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState('');
  const [audioMime, setAudioMime] = useState('');
  const [micError, setMicError] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [sentSuccess, setSentSuccess] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    resolveEventoAndConfig(slug)
      .then(({ evento: ev, config: cfg }) => {
        setEvento(ev);
        setConfig(cfg);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl, slug]);

  function stopRecordingInternal() {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== 'inactive'
    ) {
      mediaRecorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsRecording(false);
  }

  async function handleStartRecording() {
    setMicError('');
    setSubmitError('');

    if (!navigator.mediaDevices?.getUserMedia || !('MediaRecorder' in window)) {
      setMicError(
        'Seu navegador não suporta gravação de áudio direta. Você pode enviar sua carta escrita abaixo!'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const mime = pickSupportedAudioMimeType();
      const recorder = mime
        ? new MediaRecorder(stream, { mimeType: mime })
        : new MediaRecorder(stream);

      const finalMime = recorder.mimeType || mime || 'audio/webm';
      setAudioMime(finalMime);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: finalMime });
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        setAudioBlob(blob);
        setAudioUrl(URL.createObjectURL(blob));
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setElapsedSeconds(0);

      timerRef.current = window.setInterval(() => {
        setElapsedSeconds((prev) => {
          const next = prev + 1;
          if (next >= MAX_AUDIO_SECONDS) {
            stopRecordingInternal();
            return MAX_AUDIO_SECONDS;
          }
          return next;
        });
      }, 1000);
    } catch {
      setMicError(
        'Permissão do microfone negada ou indisponível. Libere o microfone nas configurações ou escreva uma carta abaixo.'
      );
    }
  }

  function handleDiscardAudio() {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl('');
    setAudioBlob(null);
    setElapsedSeconds(0);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitError('');

    const cleanName = nomeConvidado.trim();
    const cleanMsg = mensagem.trim();

    if (cleanName.length < 2) {
      setSubmitError('Informe seu nome para os noivos saberem quem enviou.');
      return;
    }

    if (!cleanMsg && !audioBlob) {
      setSubmitError('Escreva uma mensagem ou grave um áudio antes de enviar.');
      return;
    }

    setSubmitting(true);
    try {
      let uploadedAudioUrl: string | null = null;
      if (audioBlob) {
        const ext = getAudioExtension(audioMime);
        uploadedAudioUrl = await uploadMediaToBucket(audioBlob, 'AUDIO', ext);
      }

      const { error } = await supabase.from('cofre_memorias').insert({
        nome_convidado: cleanName,
        mensagem: cleanMsg || null,
        url_audio: uploadedAudioUrl,
        evento_id: evento?.id ?? null,
      });

      if (error) throw new Error(error.message);

      confetti({
        particleCount: 70,
        spread: 70,
        origin: { y: 0.35 },
        colors: ['#B86B77', '#D99BA5', '#F7E8EB', '#D4AF37'],
      });

      setNomeConvidado('');
      setMensagem('');
      handleDiscardAudio();
      setSentSuccess(true);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Erro ao guardar sua lembrança no cofre.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  const formatTimer = (sec: number) =>
    `00:${String(sec).padStart(2, '0')}`;

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center px-6 text-center">
        <Loader2 className="h-7 w-7 animate-spin text-olive" />
        <GuestBottomNav slug={evento?.slug ?? slug} modulos={evento?.modulos_ativos} />
      </div>
    );
  }

  const availability = checkEventAvailability(evento, {
    moduleKey: 'quiz_cofre',
    slugProvided: Boolean(slug),
  });
  if (!availability.allowed) {
    return <EventUnavailableScreen evento={evento} availability={availability} />;
  }

  return (
    <div className="min-h-[100dvh] pb-28">
      <div className="mx-auto max-w-xl px-5 pt-7">
        <header className="text-center">
          <p className="micro-label">
            COFRE DE MEMÓRIAS · {config.nomes_noivos.toUpperCase()}
          </p>
          <h1 className="font-editorial mt-2 text-4xl font-medium italic text-ink sm:text-5xl">
            Cartas &amp; Áudios
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-warmgray">
            Deixe um recado secreto que ficará guardado no cofre privado dos noivos —
            escrito ou em uma mensagem de voz de até 30 segundos.
          </p>
        </header>

        {sentSuccess ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mt-7 rounded-3xl border border-hairline bg-card p-8 text-center shadow-editorial"
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-olive text-white">
              <Check className="h-6 w-6" />
            </div>
            <h2 className="font-editorial mt-4 text-3xl font-medium italic text-ink">
              Guardado no Cofre!
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-warmgray">
              Sua memória foi lacrada e entregue com exclusividade para{' '}
              <strong>{config.nomes_noivos}</strong> lerem e ouvirem depois da festa.
            </p>
            <button
              type="button"
              onClick={() => setSentSuccess(false)}
              className="mt-6 inline-flex items-center gap-2 rounded-2xl border border-hairline bg-paper px-5 py-3 text-xs font-semibold uppercase tracking-[0.15em] text-ink transition hover:border-olive/50"
            >
              <RotateCcw className="h-3.5 w-3.5 text-olive" />
              Enviar outro recado
            </button>
          </motion.div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="mt-7 space-y-5 rounded-3xl border border-hairline bg-card p-6 shadow-editorial"
          >
            <div>
              <label className="micro-label block">Seu nome</label>
              <input
                type="text"
                required
                maxLength={60}
                value={nomeConvidado}
                onChange={(e) => setNomeConvidado(e.target.value)}
                placeholder="Ex.: Madrinha Carol"
                className="mt-1.5 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
              />
            </div>

            {/* Carta digital escrita */}
            <div>
              <label className="micro-label block">
                Carta escrita (opcional se gravar áudio)
              </label>
              <textarea
                rows={4}
                maxLength={1200}
                value={mensagem}
                onChange={(e) => setMensagem(e.target.value)}
                placeholder="Escreva desejos, conselhos de casamento ou uma lembrança especial para os noivos..."
                className="mt-1.5 w-full rounded-2xl border border-hairline bg-paper/60 p-3.5 text-sm leading-relaxed text-ink placeholder:text-warmgray/65 focus:border-olive focus:bg-white focus:outline-none"
              />
            </div>

            {/* Gravador de áudio até 30 segundos */}
            <div className="rounded-2xl border border-hairline bg-paper/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="micro-label">MENSAGEM DE VOZ (ATÉ 30s)</p>
                  <p className="mt-0.5 text-xs text-warmgray">
                    Opcional — grave sua voz direto pelo celular
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-olive">
                  {formatTimer(elapsedSeconds)} / 00:30
                </span>
              </div>

              {micError && (
                <p className="mt-2.5 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  {micError}
                </p>
              )}

              {!audioUrl ? (
                <div className="mt-3.5 flex items-center gap-3">
                  {!isRecording ? (
                    <button
                      type="button"
                      onClick={handleStartRecording}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-olive/40 bg-white px-4 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-olive transition hover:bg-olive hover:text-white"
                    >
                      <Mic className="h-4 w-4" />
                      Gravar Áudio
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopRecordingInternal}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-red-700"
                    >
                      <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-white" />
                      <Square className="h-3.5 w-3.5 fill-white" />
                      Parar Gravação ({MAX_AUDIO_SECONDS - elapsedSeconds}s)
                    </button>
                  )}
                </div>
              ) : (
                <div className="mt-3.5 space-y-2.5">
                  <audio controls src={audioUrl} className="w-full" />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleDiscardAudio}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Descartar e gravar outro
                    </button>
                  </div>
                </div>
              )}
            </div>

            {submitError && (
              <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {submitError}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || isRecording}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-olive px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-olive-hover disabled:opacity-55"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Guardando no cofre...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Enviar para o Cofre
                </>
              )}
            </button>

            <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-warmgray">
              <HeartHandshake className="h-3.5 w-3.5 text-olive" />
              Privado: apenas os noivos têm acesso às mensagens do cofre.
            </p>
          </form>
        )}
      </div>

      <GuestBottomNav slug={evento?.slug ?? slug} modulos={evento?.modulos_ativos} />
    </div>
  );
}
