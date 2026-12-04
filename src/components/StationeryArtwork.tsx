import type { CardDesignStyle } from '../types/database';
import { extractCoupleInitials } from '../lib/eventoScope';

export interface StationeryThemePalette {
  bgStyle: string;
  accentHex: string;
  borderHex: string;
  textHex: string;
  mutedHex: string;
  qrBorderHex: string;
  qrContainerBg: string;
  qrRounded: string;
  qrColor: string;
}

export function getStationeryPalette(
  style: CardDesignStyle
): StationeryThemePalette {
  switch (style) {
    case 'campestre':
      return {
        bgStyle: '#FDF9FA',
        accentHex: '#B86B77',
        borderHex: '#C48F98',
        textHex: '#2D2628',
        mutedHex: '#7A6B70',
        qrBorderHex: '#C48F98',
        qrContainerBg: '#FFFFFF',
        qrRounded: 'rounded-xl',
        qrColor: '#1E1A1B',
      };
    case 'botanico':
      return {
        bgStyle: '#FAF1F3',
        accentHex: '#9E5561',
        borderHex: '#B87A84',
        textHex: '#2D2628',
        mutedHex: '#7A6B70',
        qrBorderHex: '#B87A84',
        qrContainerBg: '#FFFFFF',
        qrRounded: 'rounded-xl',
        qrColor: '#1E1A1B',
      };
    case 'minimalista':
      return {
        bgStyle: '#FFFFFF',
        accentHex: '#9E5561',
        borderHex: '#B88B93',
        textHex: '#2D2628',
        mutedHex: '#7A6B70',
        qrBorderHex: '#B88B93',
        qrContainerBg: '#FFFFFF',
        qrRounded: 'rounded-sm',
        qrColor: '#1E1A1B',
      };
    case 'bordo':
      return {
        bgStyle: '#FDF9FA',
        accentHex: '#7A2E3A',
        borderHex: '#7A2E3A',
        textHex: '#2D2628',
        mutedHex: '#7A6B70',
        qrBorderHex: '#7A2E3A',
        qrContainerBg: '#FFFFFF',
        qrRounded: 'rounded-xl',
        qrColor: '#1E1A1B',
      };
    case 'kraft':
      return {
        bgStyle: '#E8DCCB',
        accentHex: '#B5634A',
        borderHex: '#B5634A',
        textHex: '#2E231D',
        mutedHex: '#6E5A4E',
        qrBorderHex: '#B5634A',
        qrContainerBg: '#FDF9FA',
        qrRounded: 'rounded-xl',
        qrColor: '#1E1A1B',
      };
  }
}

function buildScallopPath(
  w: number,
  h: number,
  pad: number,
  step: number
): string {
  const parts: string[] = [];
  const r = step / 2;

  // Topo (esquerda -> direita)
  const topCount = Math.max(4, Math.round((w - 2 * pad) / step));
  const topStep = (w - 2 * pad) / topCount;
  const tr = topStep / 2;
  parts.push(`M ${pad} ${pad}`);
  for (let i = 0; i < topCount; i += 1) {
    const x2 = pad + (i + 1) * topStep;
    parts.push(`A ${tr} ${tr * 0.9} 0 0 1 ${x2.toFixed(2)} ${pad}`);
  }

  // Direita (topo -> baixo)
  const sideCount = Math.max(6, Math.round((h - 2 * pad) / step));
  const sideStep = (h - 2 * pad) / sideCount;
  const sr = sideStep / 2;
  for (let i = 0; i < sideCount; i += 1) {
    const y2 = pad + (i + 1) * sideStep;
    parts.push(`A ${sr * 0.9} ${sr} 0 0 1 ${w - pad} ${y2.toFixed(2)}`);
  }

  // Base (direita -> esquerda)
  for (let i = topCount - 1; i >= 0; i -= 1) {
    const x2 = pad + i * topStep;
    parts.push(`A ${tr} ${tr * 0.9} 0 0 1 ${x2.toFixed(2)} ${h - pad}`);
  }

  // Esquerda (baixo -> topo)
  for (let i = sideCount - 1; i >= 0; i -= 1) {
    const y2 = pad + i * sideStep;
    parts.push(`A ${sr * 0.9} ${sr} 0 0 1 ${pad} ${y2.toFixed(2)}`);
  }

  void r;
  return parts.join(' ');
}

/**
 * Arranjo floral em SVG vetorial inspirado em aquarela de peônias dusty rose e eucalipto.
 */
function WatercolorFloralCorner({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 220"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      {/* Folhagens de eucalipto */}
      <g fill="#7C9486" opacity="0.72">
        <path d="M128 24 C155 18 182 14 205 16" stroke="#6B8376" strokeWidth="1.6" fill="none" />
        <ellipse cx="144" cy="14" rx="11" ry="7" transform="rotate(-18 144 14)" />
        <ellipse cx="164" cy="27" rx="10" ry="6.5" transform="rotate(20 164 27)" />
        <ellipse cx="182" cy="12" rx="9" ry="6" transform="rotate(-12 182 12)" />
        <ellipse cx="201" cy="21" rx="8" ry="5" transform="rotate(12 201 21)" fill="#94AB9D" />

        <path d="M22 124 C16 154 14 182 18 206" stroke="#6B8376" strokeWidth="1.6" fill="none" />
        <ellipse cx="12" cy="145" rx="7" ry="11" transform="rotate(-12 12 145)" />
        <ellipse cx="29" cy="164" rx="6.5" ry="10" transform="rotate(18 29 164)" />
        <ellipse cx="14" cy="184" rx="6" ry="9.5" transform="rotate(-15 14 184)" fill="#94AB9D" />
        <ellipse cx="24" cy="202" rx="5.5" ry="8" transform="rotate(10 24 202)" />
      </g>

      {/* Folhas botânicas adicionais em diagonal */}
      <g fill="#8DA497" opacity="0.75">
        <path d="M88 80 Q116 96 132 114 Q102 108 88 80 Z" />
        <path d="M74 96 Q86 124 94 146 Q68 128 74 96 Z" />
        <path d="M98 62 Q128 52 152 54 Q124 72 98 62 Z" />
      </g>

      {/* Rosa blush superior */}
      <g transform="translate(114, 34)">
        <circle cx="0" cy="0" r="24" fill="#E8C6CC" />
        <ellipse cx="-10" cy="-6" rx="14" ry="11" fill="#F2D7DC" transform="rotate(-22 -10 -6)" />
        <ellipse cx="10" cy="-4" rx="14" ry="11" fill="#DFB5BD" transform="rotate(24 10 -4)" />
        <ellipse cx="0" cy="9" rx="15" ry="11" fill="#F5DFE3" />
        <circle cx="0" cy="0" r="10" fill="#D59DA7" />
        <path d="M-6 0 C-6 -5 6 -5 6 0 C6 5 -5 6 -5 1" stroke="#F7E8EB" strokeWidth="1.3" />
      </g>

      {/* Rosa creme/blush inferior esquerdo */}
      <g transform="translate(34, 114)">
        <circle cx="0" cy="0" r="23" fill="#E8C6CC" />
        <ellipse cx="-9" cy="4" rx="13" ry="11" fill="#F2D7DC" transform="rotate(18 -9 4)" />
        <ellipse cx="9" cy="-5" rx="13" ry="10" fill="#DFB5BD" transform="rotate(-20 9 -5)" />
        <ellipse cx="2" cy="8" rx="13" ry="10" fill="#F7E5E8" />
        <circle cx="0" cy="0" r="9.5" fill="#D29AA4" />
        <path d="M-5 -1 C-5 -6 5 -6 5 -1 C5 4 -4 5 -4 0" stroke="#FAF0F2" strokeWidth="1.2" />
      </g>

      {/* Peônia principal Dusty Mauve */}
      <g transform="translate(56, 56)">
        <circle cx="-12" cy="-10" r="22" fill="#B57581" />
        <circle cx="14" cy="-12" r="21" fill="#A66571" />
        <circle cx="-16" cy="14" r="22" fill="#C48994" />
        <circle cx="12" cy="14" r="23" fill="#9D5C68" />
        <ellipse cx="0" cy="-18" rx="22" ry="15" fill="#C9929C" />
        <ellipse cx="-18" cy="2" rx="16" ry="20" fill="#BA7B87" />
        <ellipse cx="18" cy="2" rx="16" ry="20" fill="#B0707C" />
        <circle cx="0" cy="2" r="18" fill="#8E4E5A" />
        <ellipse cx="-4" cy="-4" rx="12" ry="9" fill="#BA7C87" transform="rotate(-15 -4 -4)" />
        <ellipse cx="5" cy="5" rx="12" ry="8" fill="#CE97A1" transform="rotate(15 5 5)" />
        {/* Miolo dourado sutil */}
        <circle cx="0" cy="1" r="6" fill="#C99E67" opacity="0.9" />
        <circle cx="-2" cy="0" r="1.4" fill="#FDF3DC" />
        <circle cx="2.5" cy="-1.5" r="1.3" fill="#FDF3DC" />
        <circle cx="1" cy="3" r="1.3" fill="#FDF3DC" />
      </g>
    </svg>
  );
}

/**
 * Ramificação botânica fina em traço dusty-rose (estilo Rosa Botânico).
 */
function BotanicalEdgeTwig({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 110 46" className={className} fill="none" aria-hidden="true">
      <path d="M4 12 C28 14 54 22 92 38" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" />
      <path d="M36 17 C44 10 52 7 60 8" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
      <ellipse cx="22" cy="21" rx="7" ry="2.8" transform="rotate(35 22 21)" stroke="currentColor" strokeWidth="1" />
      <ellipse cx="32" cy="9" rx="6.5" ry="2.6" transform="rotate(-22 32 9)" stroke="currentColor" strokeWidth="1" />
      <ellipse cx="48" cy="26" rx="7" ry="2.8" transform="rotate(42 48 26)" stroke="currentColor" strokeWidth="1" />
      <ellipse cx="58" cy="12" rx="6.5" ry="2.5" transform="rotate(-18 58 12)" stroke="currentColor" strokeWidth="1" />
      <ellipse cx="74" cy="34" rx="6.5" ry="2.6" transform="rotate(35 74 34)" stroke="currentColor" strokeWidth="1" />
      <ellipse cx="86" cy="25" rx="6" ry="2.4" transform="rotate(-10 86 25)" stroke="currentColor" strokeWidth="1" />
      <ellipse cx="99" cy="39" rx="6" ry="2.3" transform="rotate(18 99 39)" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}

/**
 * Arranjo botânico gravado fino (trigo, margaridas e folhas secas) para Kraft Editorial.
 */
function KraftEtchedFloralCorner({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 150 150" className={className} fill="none" aria-hidden="true">
      {/* Caules principais */}
      <path d="M10 140 C40 102 76 62 128 18" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M26 140 C48 116 68 96 104 72" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
      <path d="M12 114 C32 82 52 52 74 16" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />

      {/* Espiga de trigo à direita */}
      <g stroke="currentColor" strokeWidth="1" transform="translate(88, 36) rotate(38)">
        <line x1="0" y1="30" x2="0" y2="-22" />
        {[-16, -9, -2, 5, 12, 19].map((y) => (
          <g key={y}>
            <ellipse cx="-4" cy={y} rx="2.3" ry="5" transform={`rotate(-28 -4 ${y})`} fill="currentColor" fillOpacity="0.14" />
            <ellipse cx="4" cy={y - 2} rx="2.3" ry="5" transform={`rotate(28 4 ${y - 2})`} fill="currentColor" fillOpacity="0.14" />
          </g>
        ))}
      </g>

      {/* Margarida / flor silvestre central */}
      <g stroke="currentColor" strokeWidth="1" transform="translate(66, 68)">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
          <ellipse
            key={deg}
            cx="0"
            cy="-11"
            rx="3.2"
            ry="7.5"
            transform={`rotate(${deg})`}
            fill="#E8DCCB"
          />
        ))}
        <circle cx="0" cy="0" r="4.8" fill="currentColor" fillOpacity="0.35" />
      </g>

      {/* Florzinha topo */}
      <g stroke="currentColor" strokeWidth="0.95" transform="translate(114, 24)">
        {[0, 72, 144, 216, 288].map((deg) => (
          <ellipse
            key={deg}
            cx="0"
            cy="-8"
            rx="3.4"
            ry="6"
            transform={`rotate(${deg})`}
            fill="#E8DCCB"
          />
        ))}
        <circle cx="0" cy="0" r="3.5" fill="currentColor" fillOpacity="0.35" />
      </g>

      {/* Ramo de folhas */}
      <g stroke="currentColor" strokeWidth="1">
        <ellipse cx="42" cy="108" rx="4" ry="10" transform="rotate(-48 42 108)" fill="currentColor" fillOpacity="0.1" />
        <ellipse cx="52" cy="122" rx="3.8" ry="9" transform="rotate(24 52 122)" fill="currentColor" fillOpacity="0.1" />
        <ellipse cx="86" cy="96" rx="3.8" ry="9.5" transform="rotate(55 86 96)" fill="currentColor" fillOpacity="0.1" />
        <ellipse cx="106" cy="80" rx="3.5" ry="8" transform="rotate(70 106 80)" fill="currentColor" fillOpacity="0.1" />
        <ellipse cx="50" cy="44" rx="3.5" ry="8.5" transform="rotate(-12 50 44)" fill="currentColor" fillOpacity="0.1" />
      </g>
    </svg>
  );
}

interface StationeryCardDecorationsProps {
  style: CardDesignStyle;
  nomesNoivos: string;
  compact?: boolean;
  variant?: 'card' | 'display' | 'tag-rect' | 'tag-round';
}

export function StationeryBackgroundFrame({
  style,
  variant = 'card',
}: {
  style: CardDesignStyle;
  variant?: 'card' | 'display' | 'tag-rect' | 'tag-round';
}) {
  const palette = getStationeryPalette(style);
  const isRound = variant === 'tag-round';
  const isTag = variant === 'tag-rect' || variant === 'tag-round';

  if (isRound) {
    return (
      <>
        <div
          className="pointer-events-none absolute inset-1.5 rounded-full border"
          style={{ borderColor: palette.borderHex }}
        />
        <div
          className="pointer-events-none absolute inset-3 rounded-full border opacity-55"
          style={{ borderColor: palette.borderHex }}
        />
      </>
    );
  }

  if (style === 'campestre') {
    return (
      <>
        {/* Moldura dupla inclinada elegante */}
        <div
          className="pointer-events-none absolute inset-3 rounded-[2px] border transition-transform"
          style={{
            borderColor: palette.borderHex,
            transform: 'rotate(-1.15deg)',
          }}
        />
        <div
          className="pointer-events-none absolute inset-3 rounded-[2px] border opacity-75"
          style={{
            borderColor: palette.borderHex,
            transform: 'rotate(0.95deg)',
          }}
        />
        <WatercolorFloralCorner
          className={`pointer-events-none absolute -left-2 -top-2 ${
            isTag ? 'h-14 w-14' : variant === 'display' ? 'h-28 w-28' : 'h-24 w-24'
          }`}
        />
        <WatercolorFloralCorner
          className={`pointer-events-none absolute -bottom-2 -right-2 rotate-180 ${
            isTag ? 'h-14 w-14' : variant === 'display' ? 'h-28 w-28' : 'h-24 w-24'
          }`}
        />
      </>
    );
  }

  if (style === 'botanico') {
    const twigSize = isTag
      ? 'w-14 h-6'
      : variant === 'display'
        ? 'w-28 h-12'
        : 'w-24 h-10';
    return (
      <>
        <div
          className="pointer-events-none absolute inset-3 rounded-[2px] border-[1.2px]"
          style={{ borderColor: palette.borderHex }}
        />
        <BotanicalEdgeTwig
          className={`pointer-events-none absolute left-3 top-2.5 text-[#9E5561]/75 ${twigSize}`}
        />
        <BotanicalEdgeTwig
          className={`pointer-events-none absolute right-3 top-2.5 -scale-x-100 text-[#9E5561]/75 ${twigSize}`}
        />
        <BotanicalEdgeTwig
          className={`pointer-events-none absolute bottom-2.5 left-3 -scale-y-100 text-[#9E5561]/75 ${twigSize}`}
        />
        <BotanicalEdgeTwig
          className={`pointer-events-none absolute bottom-2.5 right-3 rotate-180 text-[#9E5561]/75 ${twigSize}`}
        />
      </>
    );
  }

  if (style === 'minimalista') {
    return (
      <svg
        viewBox="0 0 300 420"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="10"
          y="10"
          width="280"
          height="400"
          stroke={palette.borderHex}
          strokeWidth="1"
        />
        <rect
          x="15"
          y="15"
          width="270"
          height="390"
          stroke={palette.borderHex}
          strokeWidth="0.7"
          opacity="0.75"
        />
        {/* Cantos ornamentados em laço sutil (iguais à imagem Clássico Minimalista) */}
        {[
          'M 10 22 C 18 22 22 18 22 10',
          'M 278 10 C 278 18 282 22 290 22',
          'M 10 398 C 18 398 22 402 22 410',
          'M 278 410 C 278 402 282 398 290 398',
        ].map((d, idx) => (
          <path
            key={idx}
            d={d}
            stroke={palette.borderHex}
            strokeWidth="0.9"
          />
        ))}
        <circle cx="15" cy="15" r="3" stroke={palette.borderHex} strokeWidth="0.85" fill="#FFFFFF" />
        <circle cx="285" cy="15" r="3" stroke={palette.borderHex} strokeWidth="0.85" fill="#FFFFFF" />
        <circle cx="15" cy="405" r="3" stroke={palette.borderHex} strokeWidth="0.85" fill="#FFFFFF" />
        <circle cx="285" cy="405" r="3" stroke={palette.borderHex} strokeWidth="0.85" fill="#FFFFFF" />
      </svg>
    );
  }

  if (style === 'bordo') {
    const scallopD = buildScallopPath(300, 420, 14, isTag ? 22 : 16);
    return (
      <svg
        viewBox="0 0 300 420"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
        fill="none"
        aria-hidden="true"
      >
        <path
          d={scallopD}
          stroke={palette.borderHex}
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  // 'kraft' — Moldura aberta terracota + arranjos gravados no topo direito e canto inferior esquerdo
  const kraftSize = isTag
    ? 'h-14 w-14'
    : variant === 'display'
      ? 'h-32 w-32'
      : 'h-24 w-24';

  return (
    <>
      {/* Canto superior esquerdo aberto */}
      <div
        className="pointer-events-none absolute left-3 top-3 h-[70%] w-[70%] border-l border-t"
        style={{ borderColor: palette.borderHex }}
      />
      {/* Canto inferior direito aberto */}
      <div
        className="pointer-events-none absolute bottom-3 right-3 h-[70%] w-[70%] border-b border-r"
        style={{ borderColor: palette.borderHex }}
      />
      <KraftEtchedFloralCorner
        className={`pointer-events-none absolute right-1 top-1 rotate-90 text-[#B5634A]/85 ${kraftSize}`}
      />
      <KraftEtchedFloralCorner
        className={`pointer-events-none absolute bottom-1 left-1 text-[#B5634A]/85 ${kraftSize}`}
      />
    </>
  );
}

/**
 * Emblema superior exclusivo de cada um dos 5 estilos.
 */
export function StationeryTopEmblem({
  style,
  nomesNoivos,
  compact = false,
}: StationeryCardDecorationsProps) {
  const initials = extractCoupleInitials(nomesNoivos);
  const firstLetter = initials.replace(/\s+/g, '')[0] || 'M';

  if (style === 'campestre') {
    // Brasão ornamental com monograma central
    return (
      <div className="mx-auto mb-1 flex justify-center">
        <svg
          viewBox="0 0 64 64"
          className={compact ? 'h-7 w-7 text-[#B86B77]' : 'h-9 w-9 text-[#B86B77]'}
          fill="none"
          aria-hidden="true"
        >
          <circle cx="32" cy="32" r="20" stroke="currentColor" strokeWidth="1.2" />
          <circle cx="32" cy="32" r="16" stroke="currentColor" strokeWidth="0.7" strokeDasharray="2 2" />
          <path d="M22 14 Q32 4 42 14" stroke="currentColor" strokeWidth="1.1" />
          <path d="M10 24 Q6 32 10 40" stroke="currentColor" strokeWidth="1.1" />
          <path d="M54 24 Q58 32 54 40" stroke="currentColor" strokeWidth="1.1" />
          <path d="M24 52 Q32 58 40 52" stroke="currentColor" strokeWidth="1.1" />
          <text
            x="32"
            y="38"
            textAnchor="middle"
            fill="currentColor"
            fontFamily="Cormorant Garamond, Georgia, serif"
            fontStyle="italic"
            fontWeight="600"
            fontSize="19"
          >
            {firstLetter}
          </text>
        </svg>
      </div>
    );
  }

  if (style === 'botanico') {
    // Raminho diagonal delicado no topo
    return (
      <div className="mx-auto mb-1 flex justify-center">
        <svg
          viewBox="0 0 44 26"
          className={compact ? 'h-4 w-7 text-[#9E5561]' : 'h-5 w-8 text-[#9E5561]'}
          fill="none"
          aria-hidden="true"
        >
          <path d="M8 22 C16 15 26 9 36 5" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
          <ellipse cx="14" cy="12" rx="3.8" ry="1.8" transform="rotate(-35 14 12)" stroke="currentColor" strokeWidth="0.95" />
          <ellipse cx="22" cy="18" rx="3.8" ry="1.8" transform="rotate(20 22 18)" stroke="currentColor" strokeWidth="0.95" />
          <ellipse cx="24" cy="8" rx="3.8" ry="1.8" transform="rotate(-25 24 8)" stroke="currentColor" strokeWidth="0.95" />
          <ellipse cx="32" cy="12" rx="3.5" ry="1.7" transform="rotate(18 32 12)" stroke="currentColor" strokeWidth="0.95" />
          <ellipse cx="38" cy="5" rx="3.4" ry="1.6" transform="rotate(-12 38 5)" stroke="currentColor" strokeWidth="0.95" />
        </svg>
      </div>
    );
  }

  if (style === 'minimalista') {
    // Selo de cera circular dusty-rose 3D com iniciais do casal
    return (
      <div className="mx-auto mb-1 flex justify-center">
        <svg
          viewBox="0 0 64 64"
          className={compact ? 'h-9 w-9' : 'h-11 w-11'}
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="waxSealGrad" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#D6949F" />
              <stop offset="55%" stopColor="#B86B77" />
              <stop offset="100%" stopColor="#8C4854" />
            </radialGradient>
          </defs>
          <path
            d="M32 4 C40 4 46 8 52 12 C57 16 60 24 59 32 C60 41 55 48 50 53 C44 58 37 60 30 59 C22 60 15 56 10 50 C5 44 4 36 5 29 C4 21 9 13 15 9 C20 6 26 4 32 4 Z"
            fill="url(#waxSealGrad)"
          />
          <circle
            cx="32"
            cy="32"
            r="19"
            fill="none"
            stroke="#944D59"
            strokeWidth="1.5"
          />
          <circle
            cx="32"
            cy="32"
            r="18"
            fill="none"
            stroke="#E7B8C0"
            strokeWidth="0.7"
            opacity="0.7"
          />
          <text
            x="32"
            y="36.5"
            textAnchor="middle"
            fill="#F9E5E9"
            fontFamily="Cormorant Garamond, Georgia, serif"
            fontStyle="italic"
            fontWeight="600"
            fontSize="14"
            letterSpacing="0.5"
          >
            {initials}
          </text>
        </svg>
      </div>
    );
  }

  if (style === 'bordo') {
    // Coração desenhado à mão com duplo contorno em bordô vinho
    return (
      <div className="mx-auto mb-0.5 flex justify-center">
        <svg
          viewBox="0 0 40 36"
          className={compact ? 'h-6 w-7 text-[#7A2E3A]' : 'h-7 w-8 text-[#7A2E3A]'}
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M20 12 C18 6 10 5 8 11 C6 18 14 25 20 31 C26 25 34 18 32 11 C30 5 22 6 20 12 Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M19.5 13 C17.5 8 11.5 7.5 10 12.5 C8.5 18 15 24 20 29 C25 24 31.5 18 30 12.5 C28.5 7.5 22.5 8 19.5 13 Z"
            stroke="currentColor"
            strokeWidth="0.9"
            opacity="0.75"
          />
        </svg>
      </div>
    );
  }

  // 'kraft' — Pequeno raminho de 5 folhas gravado
  return (
    <div className="mx-auto mb-1 flex justify-center">
      <svg
        viewBox="0 0 40 28"
        className={compact ? 'h-5 w-7 text-[#B5634A]' : 'h-6 w-8 text-[#B5634A]'}
        fill="none"
        aria-hidden="true"
      >
        <path d="M20 26 L20 6" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
        <ellipse cx="20" cy="6" rx="2.3" ry="5" stroke="currentColor" strokeWidth="0.95" fill="currentColor" fillOpacity="0.14" />
        <ellipse cx="14" cy="13" rx="2.4" ry="5.5" transform="rotate(-38 14 13)" stroke="currentColor" strokeWidth="0.95" fill="currentColor" fillOpacity="0.14" />
        <ellipse cx="26" cy="13" rx="2.4" ry="5.5" transform="rotate(38 26 13)" stroke="currentColor" strokeWidth="0.95" fill="currentColor" fillOpacity="0.14" />
        <ellipse cx="13" cy="20" rx="2.3" ry="5" transform="rotate(-52 13 20)" stroke="currentColor" strokeWidth="0.95" fill="currentColor" fillOpacity="0.14" />
        <ellipse cx="27" cy="20" rx="2.3" ry="5" transform="rotate(52 27 20)" stroke="currentColor" strokeWidth="0.95" fill="currentColor" fillOpacity="0.14" />
      </svg>
    </div>
  );
}

/**
 * Divisória ornamental horizontal específica por estilo.
 */
export function StationeryDivider({ style }: { style: CardDesignStyle }) {
  const palette = getStationeryPalette(style);

  if (style === 'campestre' || style === 'bordo') {
    const color = palette.accentHex;
    return (
      <div className="mx-auto my-1.5 flex w-36 items-center justify-center">
        <svg viewBox="0 0 180 14" className="h-3 w-full" fill="none" aria-hidden="true">
          <line x1="6" y1="7" x2="66" y2="7" stroke={color} strokeWidth="0.7" opacity="0.65" />
          <path
            d="M68 7 C74 3 80 3 84 7 C88 11 92 11 96 7 C100 3 106 3 112 7 C106 11 100 11 96 7 C92 3 88 3 84 7 C80 11 74 11 68 7 Z"
            stroke={color}
            strokeWidth="0.9"
          />
          <line x1="114" y1="7" x2="174" y2="7" stroke={color} strokeWidth="0.7" opacity="0.65" />
        </svg>
      </div>
    );
  }

  return (
    <div
      className="mx-auto my-2 h-px w-32 opacity-50"
      style={{ backgroundColor: palette.borderHex }}
    />
  );
}

/**
 * Coração de marcador de missão (esboçado em bordô para o tema Coração Bordô, limpo nos demais).
 */
export function StationeryMissionHeart({
  style,
  compact = false,
}: {
  style: CardDesignStyle;
  compact?: boolean;
}) {
  const palette = getStationeryPalette(style);
  return (
    <svg
      viewBox="0 0 20 18"
      className={`mt-1 shrink-0 ${compact ? 'h-3 w-3' : 'h-3.5 w-3.5'}`}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M10 5.5 C9 2.5 5 2 4 5 C3 8.5 7 12.2 10 15.2 C13 12.2 17 8.5 16 5 C15 2 11 2.5 10 5.5 Z"
        stroke={palette.accentHex}
        strokeWidth={style === 'bordo' ? '1.65' : '1.45'}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {style === 'bordo' && (
        <path
          d="M9.6 6 C8.8 3.6 5.8 3.4 5 5.6 C4.3 8.2 7.5 11.4 10 14"
          stroke={palette.accentHex}
          strokeWidth="0.8"
          opacity="0.7"
        />
      )}
    </svg>
  );
}
