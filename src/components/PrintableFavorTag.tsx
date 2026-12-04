import { Heart } from 'lucide-react';
import type { CardDesignStyle } from '../types/database';
import { QrCodeImage } from './QrCodeImage';

export type FavorTagShape = 'redonda' | 'retangular';

interface PrintableFavorTagProps {
  nomesNoivos: string;
  shape: FavorTagShape;
  designStyle?: CardDesignStyle;
  compact?: boolean;
}

export function PrintableFavorTag({
  nomesNoivos,
  shape,
  designStyle = 'botanico',
  compact = false,
}: PrintableFavorTagProps) {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const albumUrl = `${origin}/album`;

  const styleConfig: Record<
    CardDesignStyle,
    {
      containerBg: string;
      borderClass: string;
      accentText: string;
      qrColor: string;
    }
  > = {
    botanico: {
      containerBg: 'bg-[#FDF9FA]',
      borderClass: 'border-[#E5CED5]',
      accentText: 'text-olive',
      qrColor: '#2D2628',
    },
    minimalista: {
      containerBg: 'bg-white',
      borderClass: 'border-[#F0E4E8]',
      accentText: 'text-olive',
      qrColor: '#2D2628',
    },
    campestre: {
      containerBg: 'bg-[#FFFDFD]',
      borderClass: 'border-[#ECD7DE]',
      accentText: 'text-[#9E5561]',
      qrColor: '#2D2628',
    },
    bordo: {
      containerBg: 'bg-[#FDF9F5]',
      borderClass: 'border-[#8D3B3B]/60',
      accentText: 'text-[#8D3B3B]',
      qrColor: '#2C2C2A',
    },
    kraft: {
      containerBg: 'bg-[#EFE4CE]',
      borderClass: 'border-[#C9B38C]',
      accentText: 'text-[#A96144]',
      qrColor: '#3A3129',
    },
  };

  const cfg = styleConfig[designStyle];
  const isRound = shape === 'redonda';

  return (
    <div
      className={`relative mx-auto flex flex-col items-center justify-between border text-center text-ink ${
        cfg.containerBg
      } ${cfg.borderClass} ${
        isRound
          ? compact
            ? 'h-[55mm] w-[55mm] rounded-full px-3 py-3'
            : 'h-[210px] w-[210px] rounded-full px-3.5 py-3.5'
          : compact
            ? 'h-[66mm] w-[48mm] rounded-sm px-3 py-3.5'
            : 'h-[245px] w-[178px] rounded-sm px-3.5 py-4'
      }`}
    >
      {/* Marcação sutil de furinho no topo */}
      <div className="flex flex-col items-center">
        <span className="h-2.5 w-2.5 rounded-full border border-warmgray/60 bg-white" />
      </div>

      {/* Texto de agradecimento */}
      <div className="px-1">
        <Heart
          className={`mx-auto mb-0.5 h-2.5 w-2.5 ${cfg.accentText}`}
          strokeWidth={1.8}
        />
        <p
          className={`font-editorial font-medium italic leading-tight text-ink ${
            isRound ? 'text-[10.5px]' : 'text-[12px]'
          }`}
        >
          Obrigado por fazer parte do nosso dia
        </p>
        <p
          className={`font-editorial mt-0.5 font-semibold ${cfg.accentText} ${
            isRound ? 'text-[10px]' : 'text-[11px]'
          }`}
        >
          — {nomesNoivos}
        </p>
      </div>

      {/* QR Code para /album */}
      <div className="rounded border border-hairline bg-white p-1">
        <QrCodeImage
          value={albumUrl}
          size={isRound ? (compact ? 64 : 68) : compact ? 74 : 78}
          darkColor={cfg.qrColor}
        />
      </div>

      {/* Legenda */}
      <p className="text-[7px] font-semibold uppercase tracking-[0.14em] text-warmgray">
        Acesse nossas fotos
      </p>
    </div>
  );
}
