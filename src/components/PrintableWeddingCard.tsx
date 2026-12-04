import { Heart } from 'lucide-react';
import type { CardDesignStyle, Cartao, Missao } from '../types/database';
import { QrCodeImage } from './QrCodeImage';

interface PrintableWeddingCardProps {
  cartao: Cartao;
  missoes: Missao[];
  nomesNoivos: string;
  dataCasamento: string;
  designStyle?: CardDesignStyle;
  compact?: boolean;
}

export function PrintableWeddingCard({
  cartao,
  missoes,
  nomesNoivos,
  dataCasamento,
  designStyle = 'botanico',
  compact = false,
}: PrintableWeddingCardProps) {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const targetUrl = `${origin}/m/${cartao.codigo}`;

  const styleConfig: Record<
    CardDesignStyle,
    {
      containerBg: string;
      borderClass: string;
      innerBorderClass: string;
      accentText: string;
      heartColor: string;
      qrColor: string;
    }
  > = {
    botanico: {
      containerBg: 'bg-[#FDF9FA]',
      borderClass: 'border-[#E5CED5]',
      innerBorderClass: 'border-[#F0E4E8]',
      accentText: 'text-olive',
      heartColor: 'text-olive',
      qrColor: '#2D2628',
    },
    minimalista: {
      containerBg: 'bg-white',
      borderClass: 'border-[#F0E4E8]',
      innerBorderClass: 'border-[#F7E8EB]',
      accentText: 'text-olive',
      heartColor: 'text-olive',
      qrColor: '#2D2628',
    },
    campestre: {
      containerBg: 'bg-[#FFFDFD]',
      borderClass: 'border-[#ECD7DE]',
      innerBorderClass: 'border-[#F5E7EC]',
      accentText: 'text-[#9E5561]',
      heartColor: 'text-[#9E5561]',
      qrColor: '#2D2628',
    },
    bordo: {
      containerBg: 'bg-[#FDF9F5]',
      borderClass: 'border-[#8D3B3B]/60',
      innerBorderClass: 'border-[#8D3B3B]/25 border-dashed',
      accentText: 'text-[#8D3B3B]',
      heartColor: 'text-[#8D3B3B]',
      qrColor: '#2C2C2A',
    },
    kraft: {
      containerBg: 'bg-[#EFE4CE]',
      borderClass: 'border-[#C9B38C]',
      innerBorderClass: 'border-[#D8C6A7]',
      accentText: 'text-[#A96144]',
      heartColor: 'text-[#A96144]',
      qrColor: '#3A3129',
    },
  };

  const cfg = styleConfig[designStyle];
  const guestName = cartao.nome_convidado?.trim();
  const isSixMissions = missoes.length >= 6;

  return (
    <div
      className={`relative flex w-full flex-col justify-between overflow-hidden rounded-sm border ${cfg.containerBg} ${cfg.borderClass} ${
        compact ? 'h-[130mm] p-3.5' : 'aspect-[5/7] p-5'
      } text-ink`}
    >
      {/* Moldura interna delicada */}
      <div
        className={`pointer-events-none absolute inset-2 rounded-[2px] border ${cfg.innerBorderClass}`}
      />

      {/* Decoração botânica sutil nos cantos */}
      {(designStyle === 'botanico' || designStyle === 'campestre') && (
        <>
          <svg
            viewBox="0 0 60 60"
            className={`pointer-events-none absolute left-2.5 top-2.5 h-9 w-9 opacity-45 ${cfg.accentText}`}
            fill="none"
          >
            <path
              d="M8 46C12 30 22 18 42 10"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
            <ellipse cx="18" cy="30" rx="3" ry="6" transform="rotate(-35 18 30)" fill="currentColor" opacity="0.65" />
            <ellipse cx="26" cy="21" rx="3" ry="6" transform="rotate(-55 26 21)" fill="currentColor" opacity="0.65" />
            <ellipse cx="35" cy="14" rx="2.8" ry="5.5" transform="rotate(-65 35 14)" fill="currentColor" opacity="0.65" />
          </svg>
          <svg
            viewBox="0 0 60 60"
            className={`pointer-events-none absolute bottom-2.5 right-2.5 h-9 w-9 rotate-180 opacity-45 ${cfg.accentText}`}
            fill="none"
          >
            <path
              d="M8 46C12 30 22 18 42 10"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
            <ellipse cx="18" cy="30" rx="3" ry="6" transform="rotate(-35 18 30)" fill="currentColor" opacity="0.65" />
            <ellipse cx="26" cy="21" rx="3" ry="6" transform="rotate(-55 26 21)" fill="currentColor" opacity="0.65" />
            <ellipse cx="35" cy="14" rx="2.8" ry="5.5" transform="rotate(-65 35 14)" fill="currentColor" opacity="0.65" />
          </svg>
        </>
      )}

      {designStyle === 'bordo' && (
        <div className="relative z-10 -mb-2 flex justify-center pt-0.5">
          <Heart className="h-3.5 w-3.5 fill-[#8D3B3B] text-[#8D3B3B]" />
        </div>
      )}

      {/* Cabeçalho */}
      <div className="relative z-10 text-center">
        <p className="mx-auto max-w-[92%] truncate text-[8.5px] font-semibold uppercase tracking-[0.16em] text-warmgray">
          Agente Nº {cartao.numero_agente}
          {guestName ? (
            <span className={`font-semibold ${cfg.accentText}`}> · {guestName}</span>
          ) : null}
        </p>
        <h3
          className={`font-editorial italic leading-tight text-ink ${
            compact ? 'mt-0.5 text-[23px]' : 'mt-1 text-[28px]'
          }`}
        >
          Missão Secreta
        </h3>
        <p className={`font-editorial text-xs font-medium ${cfg.accentText}`}>
          {nomesNoivos}
          {dataCasamento ? ` · ${dataCasamento}` : ''}
        </p>
        <div className="mx-auto my-1.5 h-px w-16 bg-hairline" />
      </div>

      {/* Missões (3 a 6) com coraçãozinho */}
      <ul
        className={`relative z-10 mx-auto w-full max-w-[92%] ${
          compact
            ? isSixMissions
              ? 'space-y-1'
              : 'space-y-1.5'
            : isSixMissions
              ? 'space-y-1.5'
              : 'space-y-2'
        }`}
      >
        {missoes.map((missao) => (
          <li key={String(missao.id)} className="flex items-start gap-2 text-left">
            <Heart
              className={`mt-1 shrink-0 ${cfg.heartColor} ${
                compact ? 'h-3 w-3' : 'h-3.5 w-3.5'
              }`}
              strokeWidth={1.75}
            />
            <span
              className={`font-editorial font-medium leading-snug text-ink ${
                compact
                  ? isSixMissions
                    ? 'text-[12px]'
                    : 'text-[13px]'
                  : isSixMissions
                    ? 'text-[14px]'
                    : 'text-[15px]'
              }`}
            >
              {missao.titulo}
            </span>
          </li>
        ))}
      </ul>

      {/* Base com QR Code */}
      <div className="relative z-10 mt-1.5 flex flex-col items-center pt-1 text-center">
        <div className="rounded border border-hairline bg-white p-1.5 shadow-sm">
          <QrCodeImage
            value={targetUrl}
            size={compact ? (isSixMissions ? 64 : 72) : isSixMissions ? 74 : 84}
            darkColor={cfg.qrColor}
          />
        </div>
        <p className="mt-1.5 text-[7.5px] font-semibold uppercase tracking-[0.16em] text-ink">
          Escaneie para enviar suas fotos
        </p>
        <p className="text-[8px] text-warmgray">
          Código: <span className="font-semibold tracking-wider text-ink">{cartao.codigo}</span>
        </p>
      </div>
    </div>
  );
}
