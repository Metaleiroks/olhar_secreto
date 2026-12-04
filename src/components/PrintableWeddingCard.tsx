import type { CardDesignStyle, Cartao, Missao } from '../types/database';
import { buildEventUrl } from '../lib/eventoScope';
import { QrCodeImage } from './QrCodeImage';
import {
  getStationeryPalette,
  StationeryBackgroundFrame,
  StationeryDivider,
  StationeryMissionHeart,
  StationeryTopEmblem,
} from './StationeryArtwork';

interface PrintableWeddingCardProps {
  cartao: Cartao;
  missoes: Missao[];
  nomesNoivos: string;
  dataCasamento: string;
  eventoSlug?: string;
  designStyle?: CardDesignStyle;
  compact?: boolean;
}

export function PrintableWeddingCard({
  cartao,
  missoes,
  nomesNoivos,
  dataCasamento,
  eventoSlug,
  designStyle = 'botanico',
  compact = false,
}: PrintableWeddingCardProps) {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const path = buildEventUrl(eventoSlug, `/m/${cartao.codigo}`);
  const targetUrl = `${origin}${path}`;

  const palette = getStationeryPalette(designStyle);
  const guestName = cartao.nome_convidado?.trim();
  const isSixMissions = missoes.length >= 6;

  return (
    <div
      style={{ backgroundColor: palette.bgStyle, color: palette.textHex }}
      className={`relative flex w-full flex-col justify-between overflow-hidden rounded-sm ${
        compact ? 'h-[130mm] px-5 py-4' : 'aspect-[5/7] px-6 py-5'
      }`}
    >
      <StationeryBackgroundFrame style={designStyle} variant="card" />

      {/* Cabeçalho com Brasão / Selo / Emblema */}
      <div className="relative z-10 pt-1 text-center">
        <StationeryTopEmblem
          style={designStyle}
          nomesNoivos={nomesNoivos}
          compact={compact}
        />

        <p
          style={{ color: palette.mutedHex }}
          className="mx-auto max-w-[90%] truncate text-[8px] font-semibold uppercase tracking-[0.18em]"
        >
          Agente Nº {cartao.numero_agente}
          {guestName ? (
            <span style={{ color: palette.accentHex }} className="font-semibold">
              {' '}
              · {guestName}
            </span>
          ) : null}
        </p>

        <h3
          style={{ color: palette.textHex }}
          className={`font-editorial italic leading-tight ${
            compact ? 'mt-0.5 text-[22px]' : 'mt-0.5 text-[27px]'
          }`}
        >
          Missão Secreta
        </h3>

        <p
          style={{ color: palette.accentHex }}
          className="font-editorial text-xs font-medium"
        >
          {nomesNoivos}
          {dataCasamento ? ` · ${dataCasamento}` : ''}
        </p>

        <StationeryDivider style={designStyle} />
      </div>

      {/* Missões (3 a 6) */}
      <ul
        className={`relative z-10 mx-auto w-full max-w-[88%] ${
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
            <StationeryMissionHeart style={designStyle} compact={compact} />
            <span
              style={{ color: palette.textHex }}
              className={`font-editorial font-medium leading-snug ${
                compact
                  ? isSixMissions
                    ? 'text-[11.5px]'
                    : 'text-[12.5px]'
                  : isSixMissions
                    ? 'text-[13.5px]'
                    : 'text-[14.5px]'
              }`}
            >
              {designStyle === 'kraft' ? `• ${missao.titulo}` : missao.titulo}
            </span>
          </li>
        ))}
      </ul>

      {/* Base com QR Code */}
      <div className="relative z-10 flex flex-col items-center pb-1.5 pt-1 text-center">
        <div
          style={{
            backgroundColor: palette.qrContainerBg,
            borderColor: palette.qrBorderHex,
          }}
          className={`border p-1.5 shadow-sm ${palette.qrRounded}`}
        >
          <QrCodeImage
            value={targetUrl}
            size={compact ? (isSixMissions ? 60 : 68) : isSixMissions ? 72 : 80}
            darkColor={palette.qrColor}
          />
        </div>
        <p
          style={{ color: palette.textHex }}
          className="mt-1.5 text-[7px] font-bold uppercase tracking-[0.16em]"
        >
          Escaneie para enviar suas fotos
        </p>
        <p style={{ color: palette.mutedHex }} className="text-[7.5px]">
          Código:{' '}
          <span
            style={{ color: palette.textHex }}
            className="font-semibold tracking-wider"
          >
            {cartao.codigo}
          </span>
        </p>
      </div>
    </div>
  );
}
