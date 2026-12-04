import { useState } from 'react';
import { Download, Loader2, Play, Trash2 } from 'lucide-react';
import type { Envio } from '../../types/database';
import { deleteMediaFromBucket, supabase } from '../../lib/supabase';
import { formatDateTimePt } from '../../lib/ranking';
import { downloadEnviosAsZip } from '../../lib/zipDownload';
import { StoriesViewer } from '../StoriesViewer';

interface AdminModerationTabProps {
  envios: Envio[];
  onRefresh: () => Promise<void>;
}

export function AdminModerationTab({ envios, onRefresh }: AdminModerationTabProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [storyIndex, setStoryIndex] = useState<number | null>(null);
  const [zipProgress, setZipProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  async function handleDeleteEnvio(envio: Envio) {
    if (
      !window.confirm(
        `Remover permanentemente esta lembrança de "${envio.nome_convidado}" (${envio.titulo_missao})?`
      )
    ) {
      return;
    }

    setErrorMsg('');
    setDeletingId(String(envio.id));
    try {
      const { error } = await supabase.from('envios').delete().eq('id', envio.id);
      if (error) throw new Error(error.message);

      await deleteMediaFromBucket(envio.url_midia);
      await onRefresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erro ao excluir mídia.'
      );
    } finally {
      setDeletingId(null);
    }
  }

  async function handleDownloadZip() {
    if (envios.length === 0 || zipProgress) return;
    setZipProgress({ done: 0, total: envios.length });
    try {
      await downloadEnviosAsZip(
        envios,
        'moderacao-album-missao-casamento.zip',
        (done, total) => setZipProgress({ done, total })
      );
    } finally {
      setZipProgress(null);
    }
  }

  return (
    <div className="space-y-6">
      <StoriesViewer
        items={envios}
        initialIndex={storyIndex}
        onClose={() => setStoryIndex(null)}
      />

      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-hairline bg-card p-6 shadow-editorial sm:flex-row sm:items-center">
        <div>
          <p className="micro-label">MODERAÇÃO DO ÁLBUM</p>
          <h2 className="font-editorial mt-1 text-2xl font-medium italic text-ink">
            Todas as Lembranças ({envios.length})
          </h2>
          <p className="mt-1 text-xs text-warmgray">
            Toque em qualquer imagem para ampliar ou exclua envios indesejados do
            banco e do armazenamento.
          </p>
        </div>

        <button
          type="button"
          disabled={envios.length === 0 || Boolean(zipProgress)}
          onClick={handleDownloadZip}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-olive px-5 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-olive-hover disabled:opacity-50"
        >
          {zipProgress ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Gerando ZIP ({zipProgress.done}/{zipProgress.total})
            </>
          ) : (
            <>
              <Download className="h-4 w-4" />
              Baixar ZIP ({envios.length})
            </>
          )}
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-2xl bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {errorMsg}
        </div>
      )}

      {envios.length === 0 ? (
        <div className="rounded-3xl border border-hairline bg-card p-10 text-center shadow-editorial">
          <p className="font-editorial text-2xl italic text-ink">
            Nenhuma mídia enviada ainda
          </p>
          <p className="mt-2 text-sm text-warmgray">
            As fotos e vídeos enviados pelos convidados aparecerão aqui para moderação.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {envios.map((envio, idx) => {
            const isDeleting = deletingId === String(envio.id);
            return (
              <div
                key={String(envio.id)}
                className="flex flex-col overflow-hidden rounded-2xl border border-hairline bg-card p-2.5 shadow-editorial"
              >
                <button
                  type="button"
                  onClick={() => setStoryIndex(idx)}
                  className="relative aspect-[4/5] w-full overflow-hidden rounded-xl bg-paper"
                >
                  {envio.tipo_midia === 'video' ? (
                    <>
                      <video
                        src={envio.url_midia}
                        muted
                        playsInline
                        preload="metadata"
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white">
                        <Play className="h-3.5 w-3.5 fill-white" />
                      </span>
                    </>
                  ) : (
                    <img
                      src={envio.url_midia}
                      alt={envio.titulo_missao}
                      loading="lazy"
                      className="h-full w-full object-cover transition hover:scale-[1.02]"
                    />
                  )}
                </button>

                <div className="mt-2.5 flex-1 px-0.5">
                  <p className="font-editorial line-clamp-1 text-base italic text-ink">
                    {envio.titulo_missao}
                  </p>
                  <p className="truncate text-xs font-medium text-ink">
                    {envio.nome_convidado}
                  </p>
                  <p className="text-[10px] text-warmgray">
                    {formatDateTimePt(envio.criado_em)}
                  </p>
                  {envio.legenda && (
                    <p className="mt-1 line-clamp-2 text-[11px] italic text-warmgray">
                      “{envio.legenda}”
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => handleDeleteEnvio(envio)}
                  className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50/60 px-3 py-1.5 text-[11px] font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                >
                  {isDeleting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                  Excluir
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
