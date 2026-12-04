import type { CardDesignStyle } from '../types/database';
import { buildEventUrl } from '../lib/eventoScope';
import { QrCodeImage } from './QrCodeImage';
import {
  getStationeryPalette,
  StationeryBackgroundFrame,
  StationeryDivider,
  StationeryTopEmblem,
} from './StationeryArtwork';

export type TableDisplayTarget =
  | '/cardapio'
  | '/guia'
  | '/gravata'
  | '/musica'
  | '/recados'
  | '/rsvp';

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
  {
    route: '/rsvp',
    eyebrow: 'CONFIRMAÇÃO DE PRESENÇA',
    title: 'Confirme seu RSVP',
    subtitle:
      'Escaneie com a câmera do celular para confirmar sua presença e informar restrições alimentares.',
    cta: 'ESCANEIE PARA CONFIRMAR',
  },
];

interface PrintableTableDisplayProps {
  targetRoute: TableDisplayTarget;
  nomesNoivos: string;
  dataCasamento: string;
  eventoSlug?: string;
  designStyle?: CardDesignStyle;
  compact?: boolean;
}

export function PrintableTableDisplay({
  targetRoute,
  nomesNoivos,
  dataCasamento,
  eventoSlug,
  designStyle = 'botanico',
  compact = false,
}: PrintableTableDisplayProps) {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const targetUrl = `${origin}${buildEventUrl(eventoSlug, targetRoute)}`;
  const copy =
    TABLE_DISPLAY_OPTIONS.find((o) => o.route === targetRoute) ??
    TABLE_DISPLAY_OPTIONS[0];

  const palette = getStationeryPalette(designStyle);

  return (
    <div
      style={{ backgroundColor: palette.bgStyle, color: palette.textHex }}
      className={`relative flex w-full flex-col items-center justify-between overflow-hidden rounded-sm text-center ${
        compact ? 'h-[184mm] px-7 py-9' : 'aspect-[148/210] px-7 py-8'
      }`}
    >
      <StationeryBackgroundFrame style={designStyle} variant="display" />

      {/* Cabeçalho Display A5 */}
      <div className="relative z-10 mt-2">
        <StationeryTopEmblem
          style={designStyle}
          nomesNoivos={nomesNoivos}
          compact={false}
        />

        <p
          style={{ color: palette.mutedHex }}
          className="mt-1 text-[10px] font-semibold uppercase tracking-[0.22em]"
        >
          {copy.eyebrow}
        </p>

        <h3
          style={{ color: palette.textHex }}
          className="font-editorial mt-2 text-4xl font-medium italic leading-tight"
        >
          {copy.title}
        </h3>

        <p
          style={{ color: palette.accentHex }}
          className="font-editorial mt-1.5 text-lg font-medium"
        >
          {nomesNoivos}
          {dataCasamento ? ` · ${dataCasamento}` : ''}
        </p>

        <StationeryDivider style={designStyle} />

        <p
          style={{ color: palette.mutedHex }}
          className="mx-auto mt-2 max-w-[82%] text-xs leading-relaxed"
        >
          {copy.subtitle}
        </p>
      </div>

      {/* QR Code central destacado */}
      <div className="relative z-10 my-3 flex flex-col items-center">
        <div
          style={{
            backgroundColor: palette.qrContainerBg,
            borderColor: palette.qrBorderHex,
          }}
          className={`border p-3 shadow-sm ${palette.qrRounded}`}
        >
          <QrCodeImage
            value={targetUrl}
            size={compact ? 168 : 146}
            darkColor={palette.qrColor}
          />
        </div>
      </div>

      {/* Rodapé Display A5 */}
      <div className="relative z-10 mb-2">
        <p
          style={{ color: palette.textHex }}
          className="text-[10px] font-bold uppercase tracking-[0.18em]"
        >
          {copy.cta}
        </p>
        <p style={{ color: palette.mutedHex }} className="mt-1 text-[10px]">
          Sem aplicativo · Direto no navegador
        </p>
      </div>
    </div>
  );
}
