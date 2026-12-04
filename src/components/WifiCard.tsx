import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Copy, QrCode, Wifi, X } from 'lucide-react';
import type { ConfiguracaoCasamento } from '../types/database';
import { QrCodeImage } from './QrCodeImage';

interface WifiCardProps {
  config: ConfiguracaoCasamento;
}

function escapeWifiField(val: string): string {
  return (val || '').replace(/([\\;,:"])/g, '\\$1');
}

export function WifiCard({ config }: WifiCardProps) {
  const [copied, setCopied] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);

  const ssid = (config.wifi_nome || '').trim();
  const password = (config.wifi_senha || '').trim();

  if (!ssid) return null;

  const qrPayload = password
    ? `WIFI:T:WPA;S:${escapeWifiField(ssid)};P:${escapeWifiField(password)};;`
    : `WIFI:T:nopass;S:${escapeWifiField(ssid)};;`;

  async function handleCopyPassword() {
    if (!password) return;
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <>
      <section className="rounded-3xl border border-hairline bg-card p-5 shadow-editorial">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-olive-soft text-olive">
              <Wifi className="h-5 w-5" />
            </div>
            <div>
              <p className="micro-label">WI-FI DA FESTA</p>
              <p className="mt-0.5 text-sm font-semibold text-ink">{ssid}</p>
              {password ? (
                <p className="text-xs text-warmgray">
                  Senha: <span className="font-mono font-medium text-ink">{password}</span>
                </p>
              ) : (
                <p className="text-xs text-warmgray">Rede aberta (sem senha)</p>
              )}
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {password && (
            <button
              type="button"
              onClick={handleCopyPassword}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-olive px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-olive-hover"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Copiado!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copiar Senha
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowQrModal(true)}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-hairline bg-paper px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-ink transition hover:border-olive/50 hover:bg-white"
          >
            <QrCode className="h-3.5 w-3.5 text-olive" />
            QR Code Wi-Fi
          </button>
        </div>
      </section>

      <AnimatePresence>
        {showQrModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-5 backdrop-blur-[2px]"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowQrModal(false);
            }}
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="w-full max-w-xs rounded-3xl border border-hairline bg-card p-6 text-center shadow-editorial-lg"
            >
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowQrModal(false)}
                  className="rounded-full p-1 text-warmgray hover:bg-paper"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <p className="micro-label">CONEXÃO INSTANTÂNEA</p>
              <h3 className="font-editorial mt-1 text-2xl font-medium italic text-ink">
                Wi-Fi da Festa
              </h3>
              <p className="mt-1 text-xs text-warmgray">
                Aponte a câmera do celular para conectar automaticamente na rede{' '}
                <strong className="text-ink">{ssid}</strong>.
              </p>

              <div className="mx-auto mt-4 inline-block rounded-2xl border border-hairline bg-white p-3 shadow-sm">
                <QrCodeImage value={qrPayload} size={180} />
              </div>

              {password && (
                <p className="mt-3 text-xs text-warmgray">
                  Senha: <strong className="font-mono text-ink">{password}</strong>
                </p>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
