import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import imageCompression from 'browser-image-compression';
import { Camera, Image as ImageIcon, Video, X, Check, Loader2 } from 'lucide-react';
import type { Missao, TipoMidia } from '../types/database';
import { deleteMediaFromBucket, supabase, uploadMediaToBucket } from '../lib/supabase';
import { enqueueOfflineCapture, isLikelyNetworkError } from '../lib/offlineQueue';

export interface CaptureTarget {
  missao: Missao | null; // null significa foto extra / "Algo que você flagrou"
  existingEnvioId?: number | string | null;
  existingUrl?: string | null;
}

interface CaptureModalProps {
  target: CaptureTarget | null;
  cartaoId: number | string;
  codigoCartao: string;
  eventoId?: string | null;
  nomeConvidado: string;
  permitirVideos: boolean;
  onClose: () => void;
  onUploaded: (isNewCapture: boolean) => void;
  onQueuedOffline: () => void;
}

export function CaptureModal({
  target,
  cartaoId,
  codigoCartao,
  eventoId,
  nomeConvidado,
  permitirVideos,
  onClose,
  onUploaded,
  onQueuedOffline,
}: CaptureModalProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [mediaType, setMediaType] = useState<TipoMidia>('imagem');
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [legenda, setLegenda] = useState('');
  const [statusText, setStatusText] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setSelectedFile(null);
    setPreviewUrl('');
    setLegenda('');
    setError('');
    setStatusText('');
  }, [target]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function handleFileChange(file: File | undefined) {
    if (!file) return;
    setError('');

    const isVideo = file.type.startsWith('video/');
    if (isVideo && !permitirVideos) {
      setError('O envio de vídeos não está habilitado para este casamento. Escolha uma foto.');
      return;
    }

    if (isVideo && file.size > 60 * 1024 * 1024) {
      setError('O vídeo é muito grande (máximo 60 MB). Tente um clipe mais curto.');
      return;
    }

    if (!isVideo && !file.type.startsWith('image/')) {
      setError('Formato não suportado. Selecione uma foto válida.');
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setMediaType(isVideo ? 'video' : 'imagem');
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function handleConfirmUpload() {
    if (!target || !selectedFile) return;

    setError('');
    setIsUploading(true);

    let fileToUpload: File | Blob = selectedFile;
    let extension =
      selectedFile.name.split('.').pop() || (mediaType === 'video' ? 'mp4' : 'jpg');
    const tituloMissao = target.missao
      ? target.missao.titulo
      : 'Algo que você flagrou';

    try {
      if (mediaType === 'imagem') {
        setStatusText('Otimizando foto para envio rápido...');
        const compressed = await imageCompression(selectedFile, {
          maxSizeMB: 0.5,
          maxWidthOrHeight: 1920,
          useWebWorker: true,
        });
        fileToUpload = compressed;
        extension = compressed.type === 'image/png' ? 'png' : 'jpg';
      } else {
        setStatusText('Preparando vídeo...');
      }

      if (!navigator.onLine) {
        await enqueueOfflineCapture({
          cartaoId,
          codigoCartao,
          eventoId: eventoId ?? null,
          missaoId: target.missao ? target.missao.id : null,
          tituloMissao,
          nomeConvidado,
          existingEnvioId: target.existingEnvioId ?? null,
          existingUrl: target.existingUrl ?? null,
          tipoMidia: mediaType,
          legenda: legenda.trim() || null,
          fileBlob: fileToUpload,
          extension,
        });
        onQueuedOffline();
        return;
      }

      setStatusText('Enviando lembrança...');
      const publicUrl = await uploadMediaToBucket(fileToUpload, codigoCartao, extension);

      // Se for substituição de uma missão principal já enviada, atualiza o registro existente
      if (target.existingEnvioId) {
        const { error: updateErr } = await supabase
          .from('envios')
          .update({
            url_midia: publicUrl,
            tipo_midia: mediaType,
            legenda: legenda.trim() || null,
            nome_convidado: nomeConvidado,
          })
          .eq('id', target.existingEnvioId);

        if (updateErr) throw new Error(updateErr.message);

        if (target.existingUrl) {
          await deleteMediaFromBucket(target.existingUrl);
        }
        onUploaded(false);
      } else {
        const { error: insertErr } = await supabase.from('envios').insert({
          cartao_id: cartaoId,
          missao_id: target.missao ? target.missao.id : null,
          titulo_missao: tituloMissao,
          nome_convidado: nomeConvidado,
          url_midia: publicUrl,
          tipo_midia: mediaType,
          legenda: legenda.trim() || null,
          evento_id: eventoId ?? null,
        });

        if (insertErr) throw new Error(insertErr.message);
        onUploaded(true);
      }
    } catch (err) {
      if (isLikelyNetworkError(err)) {
        try {
          await enqueueOfflineCapture({
            cartaoId,
            codigoCartao,
            eventoId: eventoId ?? null,
            missaoId: target.missao ? target.missao.id : null,
            tituloMissao,
            nomeConvidado,
            existingEnvioId: target.existingEnvioId ?? null,
            existingUrl: target.existingUrl ?? null,
            tipoMidia: mediaType,
            legenda: legenda.trim() || null,
            fileBlob: fileToUpload,
            extension,
          });
          onQueuedOffline();
          return;
        } catch {
          // cai para mensagem de erro padrão abaixo se IndexedDB falhar
        }
      }
      setError(
        err instanceof Error
          ? err.message
          : 'Erro ao enviar sua foto. Tente novamente.'
      );
    } finally {
      setIsUploading(false);
      setStatusText('');
    }
  }

  return (
    <AnimatePresence>
      {target && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isUploading) onClose();
          }}
        >
          <motion.div
            initial={{ y: '100%', opacity: 0.7 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="w-full max-w-md rounded-t-3xl border border-hairline bg-card px-6 pb-7 pt-5 shadow-editorial-lg sm:rounded-3xl"
          >
            {/* Puxador mobile */}
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-hairline sm:hidden" />

            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="micro-label">
                  {target.missao ? 'CAPTURA DE MISSÃO' : 'FLAGRA ESPONTÂNEO'}
                </p>
                <h3 className="font-editorial mt-1 text-2xl font-medium leading-tight text-ink">
                  {target.missao ? target.missao.titulo : 'Algo que você flagrou'}
                </h3>
              </div>
              <button
                type="button"
                disabled={isUploading}
                onClick={onClose}
                aria-label="Fechar"
                className="rounded-full p-1.5 text-warmgray transition hover:bg-paper hover:text-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Inputs ocultos */}
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => handleFileChange(e.target.files?.[0])}
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept={permitirVideos ? 'image/*,video/*' : 'image/*'}
              className="hidden"
              onChange={(e) => handleFileChange(e.target.files?.[0])}
            />
            {permitirVideos && (
              <input
                ref={videoInputRef}
                type="file"
                accept="video/*"
                capture="environment"
                className="hidden"
                onChange={(e) => handleFileChange(e.target.files?.[0])}
              />
            )}

            {!previewUrl ? (
              <div className="mt-6 space-y-3">
                {target.existingUrl && (
                  <div className="rounded-2xl border border-hairline bg-paper/70 p-3">
                    <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-olive">
                      Captura atual salva — selecione outra se desejar substituir
                    </p>
                    <img
                      src={target.existingUrl}
                      alt="Captura atual"
                      className="h-36 w-full rounded-xl object-cover"
                    />
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="flex w-full items-center justify-center gap-3 rounded-2xl bg-olive px-5 py-4 text-sm font-semibold text-white transition hover:bg-olive-hover"
                >
                  <Camera className="h-5 w-5" strokeWidth={1.8} />
                  Tirar foto agora
                </button>

                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="flex w-full items-center justify-center gap-3 rounded-2xl border border-hairline bg-paper/60 px-5 py-3.5 text-sm font-medium text-ink transition hover:border-olive/40 hover:bg-white"
                >
                  <ImageIcon className="h-5 w-5 text-olive" strokeWidth={1.8} />
                  {permitirVideos
                    ? 'Escolher foto ou vídeo da galeria'
                    : 'Escolher da galeria'}
                </button>

                {permitirVideos && (
                  <button
                    type="button"
                    onClick={() => videoInputRef.current?.click()}
                    className="flex w-full items-center justify-center gap-3 rounded-2xl border border-hairline bg-paper/60 px-5 py-3 text-sm font-medium text-ink transition hover:border-olive/40 hover:bg-white"
                  >
                    <Video className="h-4 w-4 text-olive" strokeWidth={1.8} />
                    Gravar vídeo agora
                  </button>
                )}
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                <div className="relative overflow-hidden rounded-2xl border border-hairline bg-paper">
                  {mediaType === 'video' ? (
                    <video
                      src={previewUrl}
                      controls
                      playsInline
                      className="max-h-64 w-full bg-black object-contain"
                    />
                  ) : (
                    <img
                      src={previewUrl}
                      alt="Prévia da foto"
                      className="max-h-64 w-full object-cover"
                    />
                  )}
                  {!isUploading && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFile(null);
                        setPreviewUrl('');
                      }}
                      className="absolute right-2.5 top-2.5 rounded-full bg-ink/75 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-sm transition hover:bg-ink"
                    >
                      Trocar
                    </button>
                  )}
                </div>

                <div>
                  <label className="micro-label block">
                    Legenda opcional
                  </label>
                  <input
                    type="text"
                    maxLength={140}
                    disabled={isUploading}
                    value={legenda}
                    onChange={(e) => setLegenda(e.target.value)}
                    placeholder="Escreva uma frase divertida ou carinhosa..."
                    className="mt-1.5 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink placeholder:text-warmgray/60 focus:border-olive focus:bg-white focus:outline-none"
                  />
                </div>

                {error && (
                  <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
                    {error}
                  </p>
                )}

                <button
                  type="button"
                  disabled={isUploading}
                  onClick={handleConfirmUpload}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-olive px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-olive-hover disabled:opacity-70"
                >
                  {isUploading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {statusText || 'Enviando...'}
                    </>
                  ) : (
                    <>
                      <Check className="h-4 w-4" />
                      {target.existingEnvioId
                        ? 'Substituir captura'
                        : 'Enviar para o álbum'}
                    </>
                  )}
                </button>
              </div>
            )}

            {error && !previewUrl && (
              <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </p>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
