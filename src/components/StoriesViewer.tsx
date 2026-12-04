import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Download, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { saveAs } from 'file-saver';
import type { Envio } from '../types/database';
import { formatDateTimePt } from '../lib/ranking';

interface StoriesViewerProps {
  items: Envio[];
  initialIndex: number | null;
  onClose: () => void;
}

const IMAGE_DURATION_MS = 5500;

export function StoriesViewer({ items, initialIndex, onClose }: StoriesViewerProps) {
  const [currentIndex, setCurrentIndex] = useState<number>(initialIndex ?? 0);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const isOpen = initialIndex !== null && items.length > 0;
  const current = isOpen ? items[currentIndex] ?? items[0] : null;

  useEffect(() => {
    if (initialIndex !== null) {
      setCurrentIndex(Math.min(Math.max(0, initialIndex), Math.max(0, items.length - 1)));
      setProgress(0);
      setPaused(false);
    }
  }, [initialIndex, items.length]);

  const goNext = useCallback(() => {
    if (currentIndex < items.length - 1) {
      setCurrentIndex((prev) => prev + 1);
      setProgress(0);
    } else {
      onClose();
    }
  }, [currentIndex, items.length, onClose]);

  const goPrev = useCallback(() => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
      setProgress(0);
    } else {
      setProgress(0);
    }
  }, [currentIndex]);

  // Navegação por teclado
  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') goNext();
      if (e.key === 'ArrowLeft') goPrev();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, goNext, goPrev, onClose]);

  // Timer automático para imagens
  useEffect(() => {
    if (!isOpen || !current || current.tipo_midia === 'video' || paused) return;

    const tickMs = 50;
    const step = (tickMs / IMAGE_DURATION_MS) * 100;

    const timer = window.setInterval(() => {
      setProgress((prev) => {
        if (prev + step >= 100) {
          return 100;
        }
        return prev + step;
      });
    }, tickMs);

    return () => window.clearInterval(timer);
  }, [isOpen, current, paused]);

  useEffect(() => {
    if (progress >= 100 && current?.tipo_midia !== 'video') {
      goNext();
    }
  }, [progress, current, goNext]);

  async function handleDownloadCurrent() {
    if (!current) return;
    try {
      const response = await fetch(current.url_midia);
      const blob = await response.blob();
      const ext = current.tipo_midia === 'video' ? 'mp4' : 'jpg';
      saveAs(blob, `${current.nome_convidado || 'lembranca'}-${current.id}.${ext}`);
    } catch {
      window.open(current.url_midia, '_blank', 'noopener,noreferrer');
    }
  }

  return (
    <AnimatePresence>
      {isOpen && current && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0B0A] text-white select-none"
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0].clientX;
            setPaused(true);
          }}
          onTouchEnd={(e) => {
            setPaused(false);
            if (touchStartX.current === null) return;
            const deltaX = e.changedTouches[0].clientX - touchStartX.current;
            touchStartX.current = null;
            if (deltaX > 50) goPrev();
            else if (deltaX < -50) goNext();
          }}
        >
          {/* Moldura responsiva de story */}
          <div className="relative flex h-full w-full max-w-lg flex-col justify-between overflow-hidden bg-black sm:my-4 sm:h-[92dvh] sm:rounded-3xl">
            {/* Gradiente superior */}
            <div className="pointer-events-none absolute inset-x-0 top-0 z-20 h-32 bg-gradient-to-b from-black/75 via-black/35 to-transparent" />

            {/* Barras de progresso + Cabeçalho */}
            <div className="relative z-30 px-4 pt-3">
              {/* Barras de progresso */}
              <div className="flex gap-1">
                {items.map((item, idx) => {
                  let widthPercent = 0;
                  if (idx < currentIndex) widthPercent = 100;
                  else if (idx === currentIndex) {
                    widthPercent = current.tipo_midia === 'video' ? 100 : progress;
                  }
                  return (
                    <div
                      key={String(item.id)}
                      className="h-[2.5px] flex-1 overflow-hidden rounded-full bg-white/30"
                    >
                      <div
                        className="h-full bg-white transition-[width] duration-75 ease-linear"
                        style={{ width: `${widthPercent}%` }}
                      />
                    </div>
                  );
                })}
              </div>

              {/* Nome do convidado + horário e botões */}
              <div className="mt-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">
                    {current.nome_convidado}
                  </p>
                  <p className="text-[11px] text-white/75">
                    {formatDateTimePt(current.criado_em)}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleDownloadCurrent}
                    aria-label="Baixar lembrança"
                    className="rounded-full bg-white/15 p-2 text-white backdrop-blur-sm transition hover:bg-white/25"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Fechar visualizador"
                    className="rounded-full bg-white/15 p-2 text-white backdrop-blur-sm transition hover:bg-white/25"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Área central da mídia */}
            <div className="relative flex flex-1 items-center justify-center overflow-hidden">
              {current.tipo_midia === 'video' ? (
                <video
                  key={current.url_midia}
                  src={current.url_midia}
                  controls
                  autoPlay
                  playsInline
                  onEnded={goNext}
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <img
                  key={current.url_midia}
                  src={current.url_midia}
                  alt={current.titulo_missao}
                  className="h-full w-full object-contain"
                />
              )}

              {/* Zonas de toque laterais (apenas para imagens para não bloquear controles do vídeo) */}
              {current.tipo_midia !== 'video' && (
                <>
                  <button
                    type="button"
                    aria-label="Foto anterior"
                    onClick={goPrev}
                    className="absolute inset-y-0 left-0 z-20 w-[34%] cursor-pointer bg-transparent"
                  />
                  <button
                    type="button"
                    aria-label="Próxima foto"
                    onClick={goNext}
                    className="absolute inset-y-0 right-0 z-20 w-[66%] cursor-pointer bg-transparent"
                  />
                </>
              )}

              {/* Setas discretas para desktop */}
              {currentIndex > 0 && (
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Anterior"
                  className="absolute left-3 top-1/2 z-30 hidden -translate-y-1/2 rounded-full bg-black/40 p-2 text-white/85 transition hover:bg-black/65 sm:block"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              )}
              {currentIndex < items.length - 1 && (
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Próxima"
                  className="absolute right-3 top-1/2 z-30 hidden -translate-y-1/2 rounded-full bg-black/40 p-2 text-white/85 transition hover:bg-black/65 sm:block"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              )}
            </div>

            {/* Gradiente inferior + Título da missão e legenda */}
            <div className="pointer-events-none relative z-20 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-5 pb-7 pt-14">
              <p className="font-editorial text-2xl font-medium italic leading-snug text-white">
                {current.titulo_missao}
              </p>
              {current.legenda && (
                <p className="mt-1 text-sm italic text-white/85">
                  “{current.legenda}”
                </p>
              )}
              <p className="mt-2 text-[10px] uppercase tracking-[0.16em] text-white/55">
                {currentIndex + 1} de {items.length}
              </p>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
