import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrCodeImageProps {
  value: string;
  size?: number;
  darkColor?: string;
  className?: string;
}

export function QrCodeImage({
  value,
  size = 140,
  darkColor = '#2C2C2A',
  className = '',
}: QrCodeImageProps) {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 1,
      color: {
        dark: darkColor,
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch((err) => {
        console.error('Erro ao gerar QR Code:', err);
      });

    return () => {
      active = false;
    };
  }, [value, size, darkColor]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`animate-pulse rounded bg-hairline/60 ${className}`}
      />
    );
  }

  return (
    <img
      src={dataUrl}
      alt={`QR Code para ${value}`}
      width={size}
      height={size}
      className={className}
    />
  );
}
