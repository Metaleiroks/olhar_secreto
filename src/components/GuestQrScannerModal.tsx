import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import { ArrowRight, Camera, Loader2, QrCode, X } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface GuestQrScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SCANNER_REGION_ID = 'guest-qr-reader-region';

export function GuestQrScannerModal({ isOpen, onClose }: GuestQrScannerModalProps) {
  const navigate = useNavigate();
  const scannerRef = useRef<Html5Qrcode | null>(null);

  const [scanning, setScanning] = useState(false);
  const [startingCamera, setStartingCamera] = useState(false);
  const [cameraError, setCameraError] = useState('');

  const [manualCode, setManualCode] = useState('');
  const [checkingCode, setCheckingCode] = useState(false);
  const [codeError, setCodeError] = useState('');

  const stopScanner = useCallback(async () => {
    const inst = scannerRef.current;
    scannerRef.current = null;
    if (inst) {
      try {
        if (inst.isScanning) {
          await inst.stop();
        }
      } catch {
        // noop
      }
      try {
        inst.clear();
      } catch {
        // noop
      }
    }
    setScanning(false);
    setStartingCamera(false);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      stopScanner();
    }
    return () => {
      stopScanner();
    };
  }, [isOpen, stopScanner]);

  const handleDecodedValue = useCallback(
    async (raw: string) => {
      const value = (raw || '').trim();
      if (!value) return;

      await stopScanner();

      if (value.startsWith('/e/') || value.startsWith('/m/')) {
        onClose();
        navigate(value);
        return;
      }

      if (/^https?:\/\//i.test(value)) {
        try {
          const parsed = new URL(value);
          if (
            parsed.pathname.startsWith('/e/') ||
            parsed.pathname.startsWith('/m/')
          ) {
            onClose();
            navigate(`${parsed.pathname}${parsed.search}`);
            return;
          }
          if (parsed.origin === window.location.origin) {
            onClose();
            navigate(`${parsed.pathname}${parsed.search}`);
            return;
          }
          window.location.href = value;
          return;
        } catch {
          // fallback below
        }
      }

      // Se o QR contiver apenas o código alfanumérico (ex.: AVGS2A)
      const cleanedCode = value.toUpperCase();
      setManualCode(cleanedCode);
      setCheckingCode(true);
      try {
        const { data } = await supabase
          .from('cartoes')
          .select('codigo')
          .ilike('codigo', cleanedCode)
          .limit(1)
          .maybeSingle();

        if (data?.codigo) {
          onClose();
          navigate(`/m/${data.codigo}`);
          return;
        }
        setCodeError(
          `QR Code lido (${value}), mas não corresponde a um cartão válido deste sistema.`
        );
      } finally {
        setCheckingCode(false);
      }
    },
    [navigate, onClose, stopScanner]
  );

  async function handleStartCamera() {
    setCameraError('');
    setCodeError('');
    setStartingCamera(true);

    try {
      await stopScanner();
      // Aguarda o container existir no DOM
      await new Promise((r) => setTimeout(r, 80));
      const scanner = new Html5Qrcode(SCANNER_REGION_ID);
      scannerRef.current = scanner;

      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 210, height: 210 } },
        (decodedText) => {
          handleDecodedValue(decodedText);
        },
        () => {
          // frame sem QR
        }
      );

      setScanning(true);
    } catch (err) {
      await stopScanner();
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('notallowed')) {
        setCameraError(
          'Permissão da câmera negada. Libere o acesso à câmera ou digite o código impresso no cartão abaixo.'
        );
      } else {
        setCameraError(
          'Não encontramos uma câmera disponível neste dispositivo. Digite o código do seu cartão abaixo.'
        );
      }
    } finally {
      setStartingCamera(false);
    }
  }

  async function handleManualSubmit(e: FormEvent) {
    e.preventDefault();
    const normalized = manualCode.trim().toUpperCase();
    if (!normalized) {
      setCodeError('Digite o código impresso no seu cartão (ex.: AVGS2A).');
      return;
    }

    setCodeError('');
    setCheckingCode(true);
    try {
      const { data, error } = await supabase
        .from('cartoes')
        .select('codigo')
        .ilike('codigo', normalized)
        .limit(1)
        .maybeSingle();

      if (error) throw new Error(error.message);
      if (!data) {
        setCodeError('Código não encontrado. Confira as letras e números do cartão.');
        return;
      }

      await stopScanner();
      onClose();
      navigate(`/m/${data.codigo}`);
    } catch (err) {
      setCodeError(
        err instanceof Error ? err.message : 'Erro ao validar o código.'
      );
    } finally {
      setCheckingCode(false);
    }
  }

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          stopScanner();
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-t-3xl border border-hairline bg-card p-6 shadow-editorial-lg sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="micro-label">ACESSO DO CONVIDADO</p>
            <h2 className="font-editorial mt-0.5 text-3xl font-medium italic text-ink">
              Escaneie seu Cartão
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              stopScanner();
              onClose();
            }}
            className="rounded-full p-1.5 text-warmgray hover:bg-paper hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-warmgray">
          Aponte a câmera para o QR Code do cartão na sua mesa ou digite o código secreto
          abaixo — sem baixar aplicativo.
        </p>

        {/* Área do Leitor QR via html5-qrcode */}
        <div className="mt-4 overflow-hidden rounded-2xl border border-hairline bg-paper p-3 text-center">
          <div
            id={SCANNER_REGION_ID}
            className={`mx-auto w-full overflow-hidden rounded-xl ${
              scanning ? 'min-h-[240px]' : 'hidden'
            }`}
          />

          {!scanning && (
            <div className="py-4">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-olive-soft text-olive">
                <QrCode className="h-6 w-6" />
              </div>
              <button
                type="button"
                disabled={startingCamera}
                onClick={handleStartCamera}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-olive px-5 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-olive-hover disabled:opacity-60"
              >
                {startingCamera ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Camera className="h-4 w-4" />
                )}
                {startingCamera ? 'Abrindo câmera...' : 'Ler QR Code pela Câmera'}
              </button>
            </div>
          )}

          {scanning && (
            <button
              type="button"
              onClick={stopScanner}
              className="mt-2.5 text-xs font-medium text-warmgray underline hover:text-ink"
            >
              Desativar câmera
            </button>
          )}

          {cameraError && (
            <p className="mt-2.5 rounded-xl bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-900">
              {cameraError}
            </p>
          )}
        </div>

        {/* Separador */}
        <div className="my-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-hairline" />
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-warmgray">
            OU DIGITE O CÓDIGO
          </span>
          <div className="h-px flex-1 bg-hairline" />
        </div>

        {/* Entrada manual de código */}
        <form onSubmit={handleManualSubmit} className="space-y-3">
          <input
            type="text"
            value={manualCode}
            onChange={(e) => {
              setManualCode(e.target.value.toUpperCase());
              if (codeError) setCodeError('');
            }}
            placeholder="Código do cartão (ex.: AVGS2A)"
            maxLength={16}
            autoCapitalize="characters"
            autoCorrect="off"
            className="w-full rounded-2xl border border-hairline bg-paper/70 px-4 py-3 text-center text-sm font-semibold uppercase tracking-[0.18em] text-ink placeholder:text-xs placeholder:font-normal placeholder:tracking-normal placeholder:text-warmgray/75 focus:border-olive focus:bg-white focus:outline-none"
          />

          {codeError && (
            <p className="text-center text-xs font-medium text-red-700">{codeError}</p>
          )}

          <button
            type="submit"
            disabled={checkingCode}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-ink px-5 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-olive disabled:opacity-60"
          >
            {checkingCode ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ArrowRight className="h-4 w-4" />
            )}
            {checkingCode ? 'Localizando...' : 'Acessar Minhas Missões'}
          </button>
        </form>
      </div>
    </div>
  );
}
