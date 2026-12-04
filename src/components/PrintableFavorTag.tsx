import type { CardDesignStyle } from '../types/database';
import { buildEventUrl } from '../lib/eventoScope';
import { QrCodeImage } from './QrCodeImage';
import {
  getStationeryPalette,
  StationeryBackgroundFrame,
  StationeryMissionHeart,
} from './StationeryArtwork';

export type FavorTagShape = 'redonda' | 'retangular';

interface PrintableFavorTagProps {
  nomesNoivos: string;
  eventoSlug?: string;
  shape: FavorTagShape;
  designStyle?: CardDesignStyle;
  compact?: boolean;
}

export function PrintableFavorTag({
  nomesNoivos,
  eventoSlug,
  shape,
  designStyle = 'botanico',
  compact = false,
}: PrintableFavorTagProps) {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const albumUrl = `${origin}${buildEventUrl(eventoSlug, '/album')}`;

  const palette = getStationeryPalette(designStyle);
  const isRound = shape === 'redonda';

  return (
    <div
      style={{ backgroundColor: palette.bgStyle, color: palette.textHex }}
      className={`relative mx-auto flex flex-col items-center justify-between overflow-hidden text-center ${
        isRound
          ? compact
            ? 'h-[55mm] w-[55mm] rounded-full px-3.5 py-3'
            : 'h-[210px] w-[210px] rounded-full px-4 py-3.5'
          : compact
            ? 'h-[66mm] w-[48mm] rounded-sm px-3 py-3.5'
            : 'h-[245px] w-[178px] rounded-sm px-3.5 py-4'
      }`}
    >
      <StationeryBackgroundFrame
        style={designStyle}
        variant={isRound ? 'tag-round' : 'tag-rect'}
      />

      {/* Marcação sutil de furinho no topo */}
      <div className="relative z-10 flex flex-col items-center">
        <span
          style={{ borderColor: palette.borderHex }}
          className="h-2.5 w-2.5 rounded-full border bg-white"
        />
      </div>

      {/* Texto de agradecimento */}
      <div className="relative z-10 px-1">
        <div className="mb-0.5 flex justify-center">
          <StationeryMissionHeart style={designStyle} compact />
        </div>
        <p
          style={{ color: palette.textHex }}
          className={`font-editorial font-medium italic leading-tight ${
            isRound ? 'text-[10.5px]' : 'text-[12px]'
          }`}
        >
          Obrigado por fazer parte do nosso dia
        </p>
        <p
          style={{ color: palette.accentHex }}
          className={`font-editorial mt-0.5 font-semibold ${
            isRound ? 'text-[10px]' : 'text-[11px]'
          }`}
        >
          — {nomesNoivos}
        </p>
      </div>

      {/* QR Code para /e/:slug/album */}
      <div
        style={{
          backgroundColor: palette.qrContainerBg,
          borderColor: palette.qrBorderHex,
        }}
        className={`relative z-10 border p-1 ${palette.qrRounded}`}
      >
        <QrCodeImage
          value={albumUrl}
          size={isRound ? (compact ? 62 : 66) : compact ? 72 : 76}
          darkColor={palette.qrColor}
        />
      </div>

      {/* Legenda */}
      <p
        style={{ color: palette.mutedHex }}
        className="relative z-10 text-[7px] font-semibold uppercase tracking-[0.14em]"
      >
        Acesse nossas fotos
      </p>
    </div>
  );
}
