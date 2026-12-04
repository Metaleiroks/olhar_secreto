import { Heart } from 'lucide-react';
import type { CardDesignStyle } from '../types/database';
import { QrCodeImage } from './QrCodeImage';

export type TableDisplayTarget =
  | '/cardapio'
  | '/guia'
  | '/gravata'
  | '/musica'
  | '/recados';

export const TABLE_DISPLAY_OPTIONS: {
  route: TableDisplayTarget;
  eyebrow: string;
  title: string;
  subtitle: string;
  cta: string;
}[] = [
  {
    route: '/cardapio',
    eyebrow: 'MENU DIGITAL DA FESTA',
    title: 'Nosso Cardápio',
    subtitle:
      'Aponte a câmera do celular para conferir entradas, pratos, doces, drinks e restrições alimentares.',
    cta: 'ESCANEIE PARA VER O CARDÁPIO',
  },
  {
    route: '/guia',
    eyebrow: 'ROTEIRO & INFORMAÇÕES',
    title: 'Guia & Horários',
    subtitle:
      'Acompanhe o cronograma da festa em tempo real, dress code e informações úteis.',
    cta: 'ESCANEIE PARA VER OS HORÁRIOS',
  },
  {
    route: '/gravata',
    eyebrow: 'OPERAÇÃO GRAVATA PIX',
    title: 'Apoie os Noivos',
    subtitle:
      'Escolha uma cota divertida, envie seu recado carinhoso e participe da brincadeira da gravata.',
    cta: 'ESCANEIE PARA PARTICIPAR',
  },
  {
    route: '/musica',
    eyebrow: 'PISTA DE DANÇA',
    title: 'Peça ao DJ',
    subtitle:
      'Sugira sua música favorita e vote nas faixas que não podem faltar na pista!',
    cta: 'ESCANEIE PARA PEDIR MÚSICA',
  },
  {
    route: '/recados',
    eyebrow: 'COFRE DE MEMÓRIAS',
    title: 'Deixe seu Recado',
    subtitle:
      'Escreva uma carta especial ou grave um áudio de até 30 segundos para os noivos guardarem para sempre.',
    cta: 'ESCANEIE PARA GRAVAR RECADOS',
  },
];

interface PrintableTableDisplayProps {
  targetRoute: TableDisplayTarget;
  nomesNoivos: string;
  dataCasamento: string;
  designStyle?: CardDesignStyle;
  compact?: boolean;
}

export function PrintableTableDisplay({
  targetRoute,
  nomesNoivos,
  dataCasamento,
  designStyle = 'botanico',
  compact = false,
}: PrintableTableDisplayProps) {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const targetUrl = `${origin}${targetRoute}`;
  const copy =
    TABLE_DISPLAY_OPTIONS.find((o) => o.route === targetRoute) ??
    TABLE_DISPLAY_OPTIONS[0];

  const styleConfig: Record<
    CardDesignStyle,
    {
      containerBg: string;
      borderClass: string;
      innerBorderClass: string;
      accentText: string;
      qrColor: string;
    }
  > = {
    botanico: {
      containerBg: 'bg-[#FDF9FA]',
      borderClass: 'border-[#E5CED5]',
      innerBorderClass: 'border-[#F0E4E8]',
      accentText: 'text-olive',
      qrColor: '#2D2628',
    },
    minimalista: {
      containerBg: 'bg-white',
      borderClass: 'border-[#F0E4E8]',
      innerBorderClass: 'border-[#F7E8EB]',
      accentText: 'text-olive',
      qrColor: '#2D2628',
    },
    campestre: {
      containerBg: 'bg-[#FFFDFD]',
      borderClass: 'border-[#ECD7DE]',
      innerBorderClass: 'border-[#F5E7EC]',
      accentText: 'text-[#9E5561]',
      qrColor: '#2D2628',
    },
    bordo: {
      containerBg: 'bg-[#FDF9F5]',
      borderClass: 'border-[#8D3B3B]/60',
      innerBorderClass: 'border-[#8D3B3B]/25 border-dashed',
      accentText: 'text-[#8D3B3B]',
      qrColor: '#2C2C2A',
    },
    kraft: {
      containerBg: 'bg-[#EFE4CE]',
      borderClass: 'border-[#C9B38C]',
      innerBorderClass: 'border-[#D8C6A7]',
      accentText: 'text-[#A96144]',
      qrColor: '#3A3129',
    },
  };

  const cfg = styleConfig[designStyle];

  return (
    <div
      className={`relative flex w-full flex-col items-center justify-between overflow-hidden rounded-sm border text-center text-ink ${
        cfg.containerBg
      } ${cfg.borderClass} ${
        compact ? 'h-[184mm] px-6 py-8' : 'aspect-[148/210] px-6 py-8'
      }`}
    >
      <div
        className={`pointer-events-none absolute inset-3 rounded-[2px] border ${cfg.innerBorderClass}`}
      />

      {(designStyle === 'botanico' || designStyle === 'campestre') && (
        <>
          <svg
            viewBox="0 0 60 60"
            className={`pointer-events-none absolute left-4 top-4 h-12 w-12 opacity-45 ${cfg.accentText}`}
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
            className={`pointer-events-none absolute bottom-4 right-4 h-12 w-12 rotate-180 opacity-45 ${cfg.accentText}`}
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
        <div className="relative z-10 -mb-3 pt-1">
          <Heart className="mx-auto h-4 w-4 fill-[#8D3B3B] text-[#8D3B3B]" />
        </div>
      )}

      {/* Cabeçalho Display A5 */}
      <div className="relative z-10 mt-2">
        <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-warmgray">
          {copy.eyebrow}
        </p>
        <h3 className="font-editorial mt-2 text-4xl font-medium italic leading-tight text-ink">
          {copy.title}
        </h3>
        <p className={`font-editorial mt-1.5 text-lg font-medium ${cfg.accentText}`}>
          {nomesNoivos}
          {dataCasamento ? ` · ${dataCasamento}` : ''}
        </p>
        <div className="mx-auto my-4 h-px w-20 bg-hairline" />
        <p className="mx-auto max-w-[85%] text-xs leading-relaxed text-warmgray">
          {copy.subtitle}
        </p>
      </div>

      {/* QR Code central destacado */}
      <div className="relative z-10 my-3 flex flex-col items-center">
        <div className="rounded-xl border border-hairline bg-white p-3 shadow-sm">
          <QrCodeImage
            value={targetUrl}
            size={compact ? 170 : 148}
            darkColor={cfg.qrColor}
          />
        </div>
      </div>

      {/* Rodapé Display A5 */}
      <div className="relative z-10 mb-2">
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ink">
          {copy.cta}
        </p>
        <p className="mt-1 text-[10px] text-warmgray">
          Sem aplicativo · Direto no navegador
        </p>
      </div>
    </div>
  );
}
