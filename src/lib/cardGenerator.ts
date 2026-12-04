import QRCode from 'qrcode';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import type { CardDesignStyle, Cartao, Missao } from '../types/database';
import { buildEventUrl, extractCoupleInitials } from './eventoScope';

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function generateUniqueShortCode(existingCodes: Set<string>, length = 6): string {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    let code = '';
    for (let i = 0; i < length; i += 1) {
      code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    if (!existingCodes.has(code)) {
      existingCodes.add(code);
      return code;
    }
  }
  const fallback = `${Date.now().toString(36).toUpperCase().slice(-4)}${Math.floor(10 + Math.random() * 89)}`;
  existingCodes.add(fallback);
  return fallback;
}

/**
 * Distribui N missões únicas por cartão com balanceamento em lote,
 * garantindo que todas as missões ativas circulem de forma equilibrada.
 */
export function distributeBalancedMissions(
  activeMissions: Missao[],
  cardCount: number,
  missionsPerCard = 5
): Missao[][] {
  if (activeMissions.length < missionsPerCard) {
    throw new Error(
      `São necessárias pelo menos ${missionsPerCard} missões ativas para gerar os cartões.`
    );
  }

  const usageCount = new Map<string, number>();
  for (const m of activeMissions) {
    usageCount.set(String(m.id), 0);
  }

  const result: Missao[][] = [];

  for (let c = 0; c < cardCount; c += 1) {
    const shuffled = [...activeMissions].sort((a, b) => {
      const diff = (usageCount.get(String(a.id)) ?? 0) - (usageCount.get(String(b.id)) ?? 0);
      if (diff !== 0) return diff;
      return Math.random() - 0.5;
    });

    const selected = shuffled.slice(0, missionsPerCard);
    const ordered = [...selected].sort(() => Math.random() - 0.5);

    for (const m of ordered) {
      usageCount.set(String(m.id), (usageCount.get(String(m.id)) ?? 0) + 1);
    }

    result.push(ordered);
  }

  return result;
}

export interface PrintableCardData {
  cartao: Cartao;
  missoes: Missao[];
}

export const CARD_DESIGN_STYLES: {
  id: CardDesignStyle;
  label: string;
  description: string;
}[] = [
  {
    id: 'campestre',
    label: 'Floral Romântico',
    description: 'Fundo creme, moldura rosé gold dupla inclinada, brasão e peônias florais',
  },
  {
    id: 'botanico',
    label: 'Rosa Botânico',
    description: 'Fundo rosado suave, moldura fina e raminhos dusty rose nas bordas',
  },
  {
    id: 'minimalista',
    label: 'Clássico Minimalista',
    description: 'Branco puro, filete duplo com laços nos cantos e selo de cera com iniciais',
  },
  {
    id: 'bordo',
    label: 'Coração Bordô',
    description: 'Borda escalopada clássica bordô e coração desenhado à mão',
  },
  {
    id: 'kraft',
    label: 'Kraft Editorial',
    description: 'Papel bege kraft com moldura aberta e botânica terracota de trigo',
  },
];

interface CanvasStationeryTheme {
  bg: string;
  border: string;
  accent: string;
  text: string;
  muted: string;
  qrBg: string;
  qrFg: string;
  qrRadius: number;
}

const CANVAS_THEMES: Record<CardDesignStyle, CanvasStationeryTheme> = {
  campestre: {
    bg: '#FDF9FA',
    border: '#C48F98',
    accent: '#B86B77',
    text: '#2D2628',
    muted: '#7A6B70',
    qrBg: '#FFFFFF',
    qrFg: '#1E1A1B',
    qrRadius: 24,
  },
  botanico: {
    bg: '#FAF1F3',
    border: '#B87A84',
    accent: '#9E5561',
    text: '#2D2628',
    muted: '#7A6B70',
    qrBg: '#FFFFFF',
    qrFg: '#1E1A1B',
    qrRadius: 24,
  },
  minimalista: {
    bg: '#FFFFFF',
    border: '#B88B93',
    accent: '#9E5561',
    text: '#2D2628',
    muted: '#7A6B70',
    qrBg: '#FFFFFF',
    qrFg: '#1E1A1B',
    qrRadius: 4,
  },
  bordo: {
    bg: '#FDF9FA',
    border: '#7A2E3A',
    accent: '#7A2E3A',
    text: '#2D2628',
    muted: '#7A6B70',
    qrBg: '#FFFFFF',
    qrFg: '#1E1A1B',
    qrRadius: 24,
  },
  kraft: {
    bg: '#E8DCCB',
    border: '#B5634A',
    accent: '#B5634A',
    text: '#2E231D',
    muted: '#6E5A4E',
    qrBg: '#FDF9FA',
    qrFg: '#1E1A1B',
    qrRadius: 24,
  },
};

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawRoundedBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  stroke: string,
  lineWidth = 2.5
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
  ctx.restore();
}

function drawWatercolorFloralCornerCanvas(
  ctx: CanvasRenderingContext2D,
  cornerX: number,
  cornerY: number,
  rotate180: boolean,
  scale = 1
) {
  ctx.save();
  ctx.translate(cornerX, cornerY);
  if (rotate180) ctx.rotate(Math.PI);
  ctx.scale(scale, scale);

  // Ramos de eucalipto
  ctx.strokeStyle = '#6B8376';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(190, 32);
  ctx.quadraticCurveTo(280, 18, 355, 28);
  ctx.stroke();

  const topLeaves: [number, number, number, string][] = [
    [235, 16, -0.3, '#7C9486'],
    [270, 42, 0.35, '#8DA497'],
    [305, 14, -0.25, '#7C9486'],
    [340, 32, 0.25, '#9AB0A3'],
  ];
  for (const [lx, ly, rot, col] of topLeaves) {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 20, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.beginPath();
  ctx.moveTo(32, 190);
  ctx.quadraticCurveTo(18, 280, 28, 355);
  ctx.stroke();
  const leftLeaves: [number, number, number, string][] = [
    [16, 235, -0.2, '#7C9486'],
    [42, 270, 0.35, '#8DA497'],
    [14, 305, -0.25, '#7C9486'],
    [32, 340, 0.2, '#9AB0A3'],
  ];
  for (const [lx, ly, rot, col] of leftLeaves) {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Rosa blush secundária superior
  const drawRose = (rx: number, ry: number, r: number, outer: string, inner: string) => {
    ctx.save();
    ctx.translate(rx, ry);
    ctx.fillStyle = outer;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F5DCE1';
    ctx.beginPath();
    ctx.ellipse(-r * 0.35, -r * 0.2, r * 0.58, r * 0.42, -0.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = inner;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#C99E67';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawRose(182, 54, 46, '#E8C5CC', '#CF949F');
  drawRose(54, 182, 44, '#E8C5CC', '#CF949F');

  // Peônia principal
  ctx.save();
  ctx.translate(92, 92);
  const petals: [number, number, number, string][] = [
    [-22, -18, 38, '#B57581'],
    [22, -20, 36, '#A66571'],
    [-24, 22, 38, '#C48994'],
    [20, 22, 39, '#9D5C68'],
    [0, 0, 34, '#8E4E5A'],
    [6, 6, 22, '#CE97A1'],
  ];
  for (const [px, py, pr, col] of petals) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#C99E67';
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawBotanicalCornerTwigCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  flipX: boolean,
  flipY: boolean,
  color: string,
  scale = 1
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale((flipX ? -1 : 1) * scale, (flipY ? -1 : 1) * scale);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.78;

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(60, 4, 130, 26, 200, 62);
  ctx.stroke();

  const leaves: [number, number, number][] = [
    [40, 22, 0.55],
    [62, -6, -0.35],
    [95, 36, 0.65],
    [118, 6, -0.25],
    [152, 50, 0.55],
    [175, 28, -0.15],
  ];
  for (const [lx, ly, rot] of leaves) {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 6.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawKraftEtchedCornerCanvas(
  ctx: CanvasRenderingContext2D,
  cornerX: number,
  cornerY: number,
  rotateDeg: number,
  color: string,
  scale = 1
) {
  ctx.save();
  ctx.translate(cornerX, cornerY);
  ctx.rotate((rotateDeg * Math.PI) / 180);
  ctx.scale(scale, scale);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.82;

  ctx.beginPath();
  ctx.moveTo(15, 250);
  ctx.quadraticCurveTo(95, 165, 220, 35);
  ctx.moveTo(45, 255);
  ctx.quadraticCurveTo(115, 195, 185, 130);
  ctx.moveTo(20, 205);
  ctx.quadraticCurveTo(65, 130, 125, 35);
  ctx.stroke();

  // Folhas & grãos gravados
  const spots: [number, number, number][] = [
    [72, 188, -0.7],
    [96, 210, 0.4],
    [142, 152, 0.85],
    [172, 125, 1.05],
    [88, 78, -0.2],
  ];
  for (const [sx, sy, rot] of spots) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 19, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Flor silvestre gravada
  ctx.save();
  ctx.translate(120, 118);
  for (let i = 0; i < 8; i += 1) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.ellipse(0, -18, 6, 14, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawHeartOutline(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  strokeColor: string,
  fillColor?: string,
  doubleSketch = false
) {
  ctx.save();
  ctx.translate(x, y);
  const s = size / 16;
  ctx.scale(s, s);
  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.bezierCurveTo(-1, -1, -8, -1, -8, 4);
    ctx.bezierCurveTo(-8, 9, -2, 12, 0, 14.5);
    ctx.bezierCurveTo(2, 12, 8, 9, 8, 4);
    ctx.bezierCurveTo(8, -1, 1, -1, 0, 4);
    ctx.closePath();
  };
  trace();

  if (fillColor) {
    ctx.fillStyle = fillColor;
    ctx.fill();
  } else {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.7;
    ctx.stroke();
    if (doubleSketch) {
      ctx.translate(0.5, 0.5);
      ctx.scale(0.92, 0.92);
      trace();
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawTopEmblemCanvas(
  ctx: CanvasRenderingContext2D,
  style: CardDesignStyle,
  centerX: number,
  centerY: number,
  nomesNoivos: string,
  scale = 1
) {
  const theme = CANVAS_THEMES[style];
  const initials = extractCoupleInitials(nomesNoivos);
  const firstLetter = initials.replace(/\s+/g, '')[0] || 'M';

  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.scale(scale, scale);

  if (style === 'campestre') {
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 25, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = theme.accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'italic 600 32px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(firstLetter, 0, 2);
  } else if (style === 'minimalista') {
    const grad = ctx.createRadialGradient(-10, -10, 4, 0, 0, 42);
    grad.addColorStop(0, '#D6949F');
    grad.addColorStop(0.55, '#B86B77');
    grad.addColorStop(1, '#8C4854');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 40, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#944D59';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 29, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#F9E5E9';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'italic 600 24px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(initials, 0, 2);
  } else if (style === 'bordo') {
    drawHeartOutline(ctx, 0, -24, 52, theme.accent, undefined, true);
  } else if (style === 'botanico') {
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-26, 12);
    ctx.quadraticCurveTo(0, -2, 28, -14);
    ctx.stroke();
    const spots: [number, number, number][] = [
      [-14, -4, -0.5],
      [0, 8, 0.3],
      [8, -8, -0.4],
      [20, 2, 0.3],
    ];
    for (const [lx, ly, rot] of spots) {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, 8, 3.6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  } else {
    // 'kraft'
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, 22);
    ctx.lineTo(0, -18);
    ctx.stroke();
    const spots: [number, number, number][] = [
      [0, -18, 0],
      [-11, -3, -0.7],
      [11, -3, 0.7],
      [-13, 10, -0.9],
      [13, 10, 0.9],
    ];
    for (const [lx, ly, rot] of spots) {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.5, 10, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.restore();
}

function drawStationeryBase(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  style: CardDesignStyle,
  scaleFactor = 1
) {
  const theme = CANVAS_THEMES[style];

  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, width, height);

  // Textura sutil de papel
  ctx.fillStyle = 'rgba(45, 38, 40, 0.015)';
  for (let i = 0; i < 1600; i += 1) {
    ctx.fillRect((i * 97) % width, (i * 173) % height, 2, 2);
  }

  const pad = Math.round(48 * scaleFactor);

  if (style === 'bordo') {
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 4.2 * scaleFactor;
    const step = 36 * scaleFactor;
    ctx.beginPath();
    for (let x = pad; x <= width - pad - step * 0.5; x += step) {
      ctx.arc(x + step / 2, pad, step / 2, Math.PI, 0, false);
    }
    for (let y = pad; y <= height - pad - step * 0.5; y += step) {
      ctx.arc(width - pad, y + step / 2, step / 2, -Math.PI / 2, Math.PI / 2, false);
    }
    for (let x = width - pad; x >= pad + step * 0.5; x -= step) {
      ctx.arc(x - step / 2, height - pad, step / 2, 0, Math.PI, false);
    }
    for (let y = height - pad; y >= pad + step * 0.5; y -= step) {
      ctx.arc(pad, y - step / 2, step / 2, Math.PI / 2, -Math.PI / 2, false);
    }
    ctx.stroke();
    return;
  }

  if (style === 'campestre') {
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.rotate((-1.15 * Math.PI) / 180);
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 2.4 * scaleFactor;
    ctx.strokeRect(-width / 2 + pad, -height / 2 + pad, width - pad * 2, height - pad * 2);
    ctx.restore();

    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.rotate((0.95 * Math.PI) / 180);
    ctx.strokeStyle = theme.border;
    ctx.globalAlpha = 0.78;
    ctx.lineWidth = 2 * scaleFactor;
    ctx.strokeRect(-width / 2 + pad, -height / 2 + pad, width - pad * 2, height - pad * 2);
    ctx.restore();

    drawWatercolorFloralCornerCanvas(ctx, 18, 18, false, scaleFactor * 0.92);
    drawWatercolorFloralCornerCanvas(ctx, width - 18, height - 18, true, scaleFactor * 0.92);
    return;
  }

  if (style === 'botanico') {
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 2.5 * scaleFactor;
    ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);

    drawBotanicalCornerTwigCanvas(ctx, pad + 8, pad + 6, false, false, theme.accent, scaleFactor * 1.1);
    drawBotanicalCornerTwigCanvas(ctx, width - pad - 8, pad + 6, true, false, theme.accent, scaleFactor * 1.1);
    drawBotanicalCornerTwigCanvas(ctx, pad + 8, height - pad - 6, false, true, theme.accent, scaleFactor * 1.1);
    drawBotanicalCornerTwigCanvas(ctx, width - pad - 8, height - pad - 6, true, true, theme.accent, scaleFactor * 1.1);
    return;
  }

  if (style === 'minimalista') {
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 2.4 * scaleFactor;
    ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);

    const inner = pad + 18 * scaleFactor;
    ctx.lineWidth = 1.4 * scaleFactor;
    ctx.globalAlpha = 0.8;
    ctx.strokeRect(inner, inner, width - inner * 2, height - inner * 2);
    ctx.globalAlpha = 1;

    const corners: [number, number][] = [
      [inner, inner],
      [width - inner, inner],
      [inner, height - inner],
      [width - inner, height - inner],
    ];
    for (const [cx, cy] of corners) {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(cx, cy, 10 * scaleFactor, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = theme.border;
      ctx.lineWidth = 1.8 * scaleFactor;
      ctx.stroke();
    }
    return;
  }

  // 'kraft' — Moldura aberta terracota + arranjos gravados nos cantos
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 2.4 * scaleFactor;
  ctx.beginPath();
  ctx.moveTo(pad, height * 0.72);
  ctx.lineTo(pad, pad);
  ctx.lineTo(width * 0.72, pad);
  ctx.moveTo(width - pad, height * 0.28);
  ctx.lineTo(width - pad, height - pad);
  ctx.lineTo(width * 0.28, height - pad);
  ctx.stroke();

  drawKraftEtchedCornerCanvas(ctx, width - 20, 20, 90, theme.border, scaleFactor * 1.15);
  drawKraftEtchedCornerCanvas(ctx, 20, height - 20, 0, theme.border, scaleFactor * 1.15);
}

/**
 * Renderiza um cartão individual em PNG de alta resolução (1200 x 1680 px — ~300 DPI)
 * pronto para corte e impressão no Cricut Design Space.
 */
export async function renderCardToHighResPngBlob(
  data: PrintableCardData,
  nomesNoivos: string,
  dataCasamento: string,
  style: CardDesignStyle = 'botanico',
  originUrl = window.location.origin,
  eventoSlug?: string
): Promise<Blob> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const width = 1200;
  const height = 1680;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D não disponível.');

  const theme = CANVAS_THEMES[style];
  drawStationeryBase(ctx, width, height, style, 1);
  drawTopEmblemCanvas(ctx, style, width / 2, 138, nomesNoivos, 1.05);

  // Cabeçalho do cartão
  ctx.textAlign = 'center';
  const guestName = data.cartao.nome_convidado?.trim();
  const agentTag = guestName
    ? `AGENTE Nº ${data.cartao.numero_agente}  ·  ${guestName}`
    : `A G E N T E   N º   ${data.cartao.numero_agente}`;

  ctx.fillStyle = guestName ? theme.accent : theme.muted;
  let tagFontSize = guestName ? 22 : 20;
  ctx.font = `600 ${tagFontSize}px "Plus Jakarta Sans", sans-serif`;
  while (ctx.measureText(agentTag).width > width - 230 && tagFontSize > 15) {
    tagFontSize -= 1;
    ctx.font = `600 ${tagFontSize}px "Plus Jakarta Sans", sans-serif`;
  }
  ctx.fillText(agentTag, width / 2, 224);

  // Título "Missão Secreta"
  ctx.fillStyle = theme.text;
  ctx.font = 'italic 500 86px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('Missão Secreta', width / 2, 314);

  // Nomes dos noivos e data
  ctx.fillStyle = theme.accent;
  ctx.font = '500 34px "Cormorant Garamond", Georgia, serif';
  const coupleLine = dataCasamento ? `${nomesNoivos}  ·  ${dataCasamento}` : nomesNoivos;
  ctx.fillText(coupleLine, width / 2, 368);

  // Divisor ornamental
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 150, 405);
  ctx.lineTo(width / 2 + 150, 405);
  ctx.stroke();

  // Lista das missões (3 a 6)
  const missionsToDraw = data.missoes;
  const count = missionsToDraw.length;
  const missionFontSize = count >= 6 ? 29 : count <= 4 ? 34 : 32;
  const lineAdvance = count >= 6 ? 36 : 40;
  const singleStep = count >= 6 ? 86 : count <= 4 ? 108 : 94;
  const doubleStep = count >= 6 ? 110 : count <= 4 ? 136 : 120;

  const leftMargin = 160;
  const maxTextWidth = width - leftMargin - 135;

  ctx.font = `500 ${missionFontSize}px "Cormorant Garamond", Georgia, serif`;
  let estimatedTotalHeight = 0;
  for (const m of missionsToDraw) {
    const label = style === 'kraft' ? `• ${m.titulo}` : m.titulo;
    const lines = wrapTextLines(ctx, label, maxTextWidth);
    estimatedTotalHeight += lines.length > 1 ? doubleStep : singleStep;
  }
  const availableTop = 480;
  const availableBottom = 1140;
  const verticalOffset = Math.max(
    0,
    Math.floor((availableBottom - availableTop - estimatedTotalHeight) / 2)
  );
  let currentY = availableTop + Math.min(verticalOffset, 60);

  ctx.textAlign = 'left';
  for (const missao of missionsToDraw) {
    drawHeartOutline(
      ctx,
      leftMargin,
      currentY - 16,
      count >= 6 ? 20 : 22,
      theme.accent,
      undefined,
      style === 'bordo'
    );

    ctx.fillStyle = theme.text;
    ctx.font = `500 ${missionFontSize}px "Cormorant Garamond", Georgia, serif`;
    const label = style === 'kraft' ? `• ${missao.titulo}` : missao.titulo;
    const lines = wrapTextLines(ctx, label, maxTextWidth);

    lines.slice(0, 2).forEach((line, lineIdx) => {
      ctx.fillText(line, leftMargin + 42, currentY + lineIdx * lineAdvance);
    });

    currentY += lines.length > 1 ? doubleStep : singleStep;
  }

  // QR Code nítido com URL isolada do evento (/e/:slug/m/:codigo)
  const targetPath = buildEventUrl(eventoSlug, `/m/${data.cartao.codigo}`);
  const targetUrl = `${originUrl}${targetPath}`;
  const qrDataUrl = await QRCode.toDataURL(targetUrl, {
    width: 340,
    margin: 2,
    color: {
      dark: theme.qrFg,
      light: '#FFFFFF',
    },
    errorCorrectionLevel: 'M',
  });

  const qrImg = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = qrDataUrl;
  });

  const qrSize = 250;
  const qrX = width / 2 - qrSize / 2;
  const qrY = height - 450;

  drawRoundedBox(
    ctx,
    qrX - 18,
    qrY - 18,
    qrSize + 36,
    qrSize + 36,
    theme.qrRadius,
    theme.qrBg,
    theme.border,
    2.5
  );
  ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

  ctx.textAlign = 'center';
  ctx.fillStyle = theme.text;
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('ESCANEIE PARA ENVIAR SUAS FOTOS', width / 2, qrY + qrSize + 60);

  ctx.fillStyle = theme.muted;
  ctx.font = '500 21px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`Código: ${data.cartao.codigo}`, width / 2, qrY + qrSize + 96);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error('Falha ao gerar PNG do cartão.'));
        else resolve(blob);
      },
      'image/png',
      1.0
    );
  });
}

export async function downloadSingleCardPng(
  data: PrintableCardData,
  nomesNoivos: string,
  dataCasamento: string,
  style: CardDesignStyle,
  eventoSlug?: string
): Promise<void> {
  const blob = await renderCardToHighResPngBlob(
    data,
    nomesNoivos,
    dataCasamento,
    style,
    window.location.origin,
    eventoSlug
  );
  const num = String(data.cartao.numero_agente).padStart(2, '0');
  saveAs(blob, `cartao-agente-${num}-${data.cartao.codigo}.png`);
}

export async function downloadAllCardsPngZip(
  cards: PrintableCardData[],
  nomesNoivos: string,
  dataCasamento: string,
  style: CardDesignStyle,
  onProgress?: (done: number, total: number) => void,
  eventoSlug?: string
): Promise<void> {
  if (cards.length === 0) return;
  const zip = new JSZip();
  const folder = zip.folder('cartoes-cricut-png') ?? zip;

  for (let i = 0; i < cards.length; i += 1) {
    const item = cards[i];
    const blob = await renderCardToHighResPngBlob(
      item,
      nomesNoivos,
      dataCasamento,
      style,
      window.location.origin,
      eventoSlug
    );
    const num = String(item.cartao.numero_agente).padStart(3, '0');
    folder.file(`agente-${num}-${item.cartao.codigo}.png`, blob);
    onProgress?.(i + 1, cards.length);
    if (i % 5 === 4) {
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  const out = await zip.generateAsync({ type: 'blob' });
  saveAs(out, `cartoes-${eventoSlug || 'casamento'}-cricut-png.zip`);
}

export async function downloadTableDisplayPng(
  options: {
    route: string;
    eyebrow: string;
    title: string;
    subtitle: string;
    cta: string;
  },
  nomesNoivos: string,
  dataCasamento: string,
  style: CardDesignStyle = 'botanico',
  originUrl = window.location.origin,
  eventoSlug?: string
): Promise<void> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const width = 1480;
  const height = 2100;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D não disponível.');

  const theme = CANVAS_THEMES[style];
  drawStationeryBase(ctx, width, height, style, 1.24);
  drawTopEmblemCanvas(ctx, style, width / 2, 165, nomesNoivos, 1.3);

  ctx.textAlign = 'center';
  ctx.fillStyle = theme.muted;
  ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(options.eyebrow, width / 2, 275);

  ctx.fillStyle = theme.text;
  ctx.font = 'italic 500 112px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(options.title, width / 2, 395);

  ctx.fillStyle = theme.accent;
  ctx.font = '500 44px "Cormorant Garamond", Georgia, serif';
  const coupleLine = dataCasamento ? `${nomesNoivos}  ·  ${dataCasamento}` : nomesNoivos;
  ctx.fillText(coupleLine, width / 2, 466);

  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 180, 515);
  ctx.lineTo(width / 2 + 180, 515);
  ctx.stroke();

  ctx.fillStyle = theme.muted;
  ctx.font = '400 30px "Plus Jakarta Sans", sans-serif';
  const subLines = wrapTextLines(ctx, options.subtitle, width - 300);
  subLines.slice(0, 3).forEach((line, i) => {
    ctx.fillText(line, width / 2, 588 + i * 44);
  });

  const targetUrl = `${originUrl}${buildEventUrl(eventoSlug, options.route)}`;
  const qrDataUrl = await QRCode.toDataURL(targetUrl, {
    width: 600,
    margin: 2,
    color: { dark: theme.qrFg, light: '#FFFFFF' },
    errorCorrectionLevel: 'M',
  });
  const qrImg = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = qrDataUrl;
  });

  const qrSize = 540;
  const qrX = width / 2 - qrSize / 2;
  const qrY = 830;
  drawRoundedBox(
    ctx,
    qrX - 28,
    qrY - 28,
    qrSize + 56,
    qrSize + 56,
    theme.qrRadius * 1.2,
    theme.qrBg,
    theme.border,
    3
  );
  ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

  ctx.fillStyle = theme.text;
  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(options.cta, width / 2, qrY + qrSize + 95);

  ctx.fillStyle = theme.muted;
  ctx.font = '400 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Sem aplicativo · Direto no navegador', width / 2, qrY + qrSize + 140);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Falha ao gerar PNG do Display A5.'))),
      'image/png',
      1.0
    );
  });
  const routeSlug = options.route.replace(/\//g, '') || 'mesa';
  saveAs(blob, `display-mesa-A5-${routeSlug}.png`);
}

export async function downloadFavorTagPng(
  nomesNoivos: string,
  shape: 'redonda' | 'retangular',
  style: CardDesignStyle = 'botanico',
  originUrl = window.location.origin,
  eventoSlug?: string
): Promise<void> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const isRound = shape === 'redonda';
  const width = isRound ? 680 : 620;
  const height = isRound ? 680 : 860;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D não disponível.');

  const theme = CANVAS_THEMES[style];

  ctx.save();
  if (isRound) {
    ctx.beginPath();
    ctx.arc(width / 2, height / 2, width / 2 - 4, 0, Math.PI * 2);
    ctx.clip();
  }

  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, width, height);

  if (isRound) {
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(width / 2, height / 2, width / 2 - 14, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(width / 2, height / 2, width / 2 - 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  } else {
    drawStationeryBase(ctx, width, height, style, 0.52);
  }

  // Marcação sutil do furinho no topo
  ctx.beginPath();
  ctx.arc(width / 2, isRound ? 56 : 64, 11, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 2;
  ctx.stroke();

  drawHeartOutline(ctx, width / 2, isRound ? 94 : 112, 18, theme.accent, theme.accent);

  ctx.textAlign = 'center';
  ctx.fillStyle = theme.text;
  ctx.font = `italic 500 ${isRound ? 30 : 34}px "Cormorant Garamond", Georgia, serif`;
  const phrase = 'Obrigado por fazer parte do nosso dia';
  const lines = wrapTextLines(ctx, phrase, width - 130);
  const baseTextY = isRound ? 148 : 176;
  lines.slice(0, 2).forEach((line, idx) => {
    ctx.fillText(line, width / 2, baseTextY + idx * 36);
  });

  ctx.fillStyle = theme.accent;
  ctx.font = `600 ${isRound ? 28 : 30}px "Cormorant Garamond", Georgia, serif`;
  ctx.fillText(`— ${nomesNoivos}`, width / 2, baseTextY + lines.length * 36 + 6);

  const albumUrl = `${originUrl}${buildEventUrl(eventoSlug, '/album')}`;
  const qrDataUrl = await QRCode.toDataURL(albumUrl, {
    width: 360,
    margin: 2,
    color: { dark: theme.qrFg, light: '#FFFFFF' },
    errorCorrectionLevel: 'M',
  });
  const qrImg = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = qrDataUrl;
  });

  const qrSize = isRound ? 236 : 270;
  const qrX = width / 2 - qrSize / 2;
  const qrY = isRound ? 290 : 350;
  drawRoundedBox(
    ctx,
    qrX - 12,
    qrY - 12,
    qrSize + 24,
    qrSize + 24,
    theme.qrRadius * 0.65,
    theme.qrBg,
    theme.border,
    2
  );
  ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

  ctx.fillStyle = theme.muted;
  ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('ACESSE NOSSAS FOTOS', width / 2, qrY + qrSize + 44);

  ctx.restore();

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Falha ao gerar PNG da Tag.'))),
      'image/png',
      1.0
    );
  });
  saveAs(blob, `tag-lembrancinha-${shape}-${eventoSlug || 'casamento'}.png`);
}
