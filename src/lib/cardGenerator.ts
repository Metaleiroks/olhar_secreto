import QRCode from 'qrcode';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import type { CardDesignStyle, Cartao, Missao } from '../types/database';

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
 * Distribui 5 missões únicas por cartão com balanceamento em lote,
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
    // Ordena por menor uso com leve desempate aleatório para gerar combinações únicas
    const shuffled = [...activeMissions].sort((a, b) => {
      const diff = (usageCount.get(String(a.id)) ?? 0) - (usageCount.get(String(b.id)) ?? 0);
      if (diff !== 0) return diff;
      return Math.random() - 0.5;
    });

    const selected = shuffled.slice(0, missionsPerCard);
    // Embaralha a ordem no cartão para variar a posição 01..05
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
    id: 'botanico',
    label: 'Rosa Botânico',
    description: 'Fundo rosado suave com moldura sutil e raminhos dusty rose',
  },
  {
    id: 'minimalista',
    label: 'Clássico Minimalista',
    description: 'Papelaria branca pura com filete duplo e selo rosa editorial',
  },
  {
    id: 'campestre',
    label: 'Floral Romântico',
    description: 'Flores delicadas nos cantos em tom dusty rose suave',
  },
  {
    id: 'bordo',
    label: 'Coração Bordô',
    description: 'Borda escalopada clássica com coração desenhado à mão',
  },
  {
    id: 'kraft',
    label: 'Kraft Editorial',
    description: 'Tom bege artesanal com traço botânico terracota',
  },
];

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

function drawOliveSprig(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  scale = 1,
  color = '#B86B77'
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.4;

  // Caule curvo
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(28, -45, 75, -80);
  ctx.stroke();

  // Folhinhas ao longo do caule
  const leaves: [number, number, number][] = [
    [16, -24, -0.8],
    [22, -26, 0.3],
    [36, -48, -0.9],
    [45, -48, 0.25],
    [58, -68, -0.75],
    [75, -80, -0.35],
  ];

  for (const [lx, ly, rot] of leaves) {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, -10, 5.5, 13, 0, 0, Math.PI * 2);
    ctx.globalAlpha = 0.72;
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function drawHeartOutline(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  strokeColor: string,
  fillColor?: string
) {
  ctx.save();
  ctx.translate(x, y);
  const s = size / 16;
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.bezierCurveTo(-1, -1, -8, -1, -8, 4);
  ctx.bezierCurveTo(-8, 9, -2, 12, 0, 14.5);
  ctx.bezierCurveTo(2, 12, 8, 9, 8, 4);
  ctx.bezierCurveTo(8, -1, 1, -1, 0, 4);
  ctx.closePath();

  if (fillColor) {
    ctx.fillStyle = fillColor;
    ctx.fill();
  } else {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.restore();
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
  originUrl = window.location.origin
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

  const paletteMap: Record<
    CardDesignStyle,
    {
      bg: string;
      border: string;
      accent: string;
      text: string;
      muted: string;
      qrFg: string;
    }
  > = {
    botanico: {
      bg: '#FDF9FA',
      border: '#E5CED5',
      accent: '#B86B77',
      text: '#2D2628',
      muted: '#7A6B70',
      qrFg: '#2D2628',
    },
    minimalista: {
      bg: '#FFFFFF',
      border: '#F0E4E8',
      accent: '#B86B77',
      text: '#2D2628',
      muted: '#7A6B70',
      qrFg: '#2D2628',
    },
    campestre: {
      bg: '#FFFDFD',
      border: '#ECD7DE',
      accent: '#9E5561',
      text: '#2D2628',
      muted: '#7A6B70',
      qrFg: '#2D2628',
    },
    bordo: {
      bg: '#FDF9F5',
      border: '#8D3B3B',
      accent: '#8D3B3B',
      text: '#2C2C2A',
      muted: '#7A766E',
      qrFg: '#2C2C2A',
    },
    kraft: {
      bg: '#EFE4CE',
      border: '#C9B38C',
      accent: '#A96144',
      text: '#3A3129',
      muted: '#756657',
      qrFg: '#3A3129',
    },
  };

  const theme = paletteMap[style];

  // Fundo do papel
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, width, height);

  // Textura sutil de papel algodão
  ctx.fillStyle = 'rgba(44, 44, 42, 0.015)';
  for (let i = 0; i < 1800; i += 1) {
    const rx = (i * 97) % width;
    const ry = (i * 173) % height;
    ctx.fillRect(rx, ry, 2, 2);
  }

  // Molduras específicas por tema
  if (style === 'bordo') {
    // Borda escalopada clássica
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 4;
    const pad = 52;
    const step = 36;
    ctx.beginPath();
    for (let x = pad; x <= width - pad; x += step) {
      ctx.arc(x, pad, step / 2, Math.PI, 0, false);
    }
    for (let y = pad; y <= height - pad; y += step) {
      ctx.arc(width - pad, y, step / 2, -Math.PI / 2, Math.PI / 2, false);
    }
    for (let x = width - pad; x >= pad; x -= step) {
      ctx.arc(x, height - pad, step / 2, 0, Math.PI, false);
    }
    for (let y = height - pad; y >= pad; y -= step) {
      ctx.arc(pad, y, step / 2, Math.PI / 2, -Math.PI / 2, false);
    }
    ctx.stroke();

    // Pequeno coração no topo central
    drawHeartOutline(ctx, width / 2, 108, 36, theme.accent, theme.accent);
  } else {
    // Moldura dupla editorial
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(48, 48, width - 96, height - 96);

    ctx.strokeStyle = theme.border;
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(64, 64, width - 128, height - 128);
    ctx.globalAlpha = 1;

    if (style === 'botanico') {
      drawOliveSprig(ctx, 88, 220, 0.25, 1.35, theme.accent);
      drawOliveSprig(ctx, width - 88, height - 210, Math.PI + 0.25, 1.35, theme.accent);
    } else if (style === 'campestre') {
      drawOliveSprig(ctx, 130, 170, 0.75, 1.15, theme.accent);
      drawOliveSprig(ctx, width - 130, 170, 2.35, 1.15, theme.accent);
      drawOliveSprig(ctx, 130, height - 140, -0.75, 1.1, theme.accent);
      drawOliveSprig(ctx, width - 130, height - 140, -2.35, 1.1, theme.accent);
    } else if (style === 'kraft') {
      drawOliveSprig(ctx, width - 110, 250, 2.55, 1.8, theme.accent);
      drawOliveSprig(ctx, 110, height - 190, -0.5, 1.4, theme.accent);
    }
  }

  // Cabeçalho do cartão
  ctx.textAlign = 'center';
  const guestName = data.cartao.nome_convidado?.trim();
  const agentTag = guestName
    ? `AGENTE Nº ${data.cartao.numero_agente}  ·  ${guestName}`
    : `A G E N T E   N º   ${data.cartao.numero_agente}`;

  ctx.fillStyle = guestName ? theme.accent : theme.muted;
  let tagFontSize = guestName ? 24 : 22;
  ctx.font = `600 ${tagFontSize}px "Plus Jakarta Sans", sans-serif`;
  while (ctx.measureText(agentTag).width > width - 190 && tagFontSize > 16) {
    tagFontSize -= 1;
    ctx.font = `600 ${tagFontSize}px "Plus Jakarta Sans", sans-serif`;
  }
  ctx.fillText(agentTag, width / 2, 182);

  // Título "Missão Secreta"
  ctx.fillStyle = theme.text;
  ctx.font = 'italic 500 90px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('Missão Secreta', width / 2, 278);

  // Nomes dos noivos e data
  ctx.fillStyle = theme.accent;
  ctx.font = '500 34px "Cormorant Garamond", Georgia, serif';
  const coupleLine = dataCasamento ? `${nomesNoivos}  ·  ${dataCasamento}` : nomesNoivos;
  ctx.fillText(coupleLine, width / 2, 332);

  // Divisor fino
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 140, 368);
  ctx.lineTo(width / 2 + 140, 368);
  ctx.stroke();

  // Subtítulo convidativo
  ctx.fillStyle = theme.muted;
  ctx.font = '400 23px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Capture estes momentos especiais sem ninguém perceber:', width / 2, 418);

  // Lista das missões (3 a 6) com coraçãozinho na frente
  const missionsToDraw = data.missoes;
  const count = missionsToDraw.length;
  const missionFontSize = count >= 6 ? 30 : count <= 4 ? 35 : 33;
  const lineAdvance = count >= 6 ? 36 : 40;
  const singleStep = count >= 6 ? 88 : count <= 4 ? 112 : 96;
  const doubleStep = count >= 6 ? 112 : count <= 4 ? 140 : 124;

  const leftMargin = 148;
  const maxTextWidth = width - leftMargin - 120;

  // Calcula altura total estimada para centralizar elegantemente entre 465 e 1165
  ctx.font = `500 ${missionFontSize}px "Cormorant Garamond", Georgia, serif`;
  let estimatedTotalHeight = 0;
  for (const m of missionsToDraw) {
    const lines = wrapTextLines(ctx, m.titulo, maxTextWidth);
    estimatedTotalHeight += lines.length > 1 ? doubleStep : singleStep;
  }
  const availableTop = 480;
  const availableBottom = 1165;
  const verticalOffset = Math.max(
    0,
    Math.floor((availableBottom - availableTop - estimatedTotalHeight) / 2)
  );
  let currentY = availableTop + Math.min(verticalOffset, 70);

  ctx.textAlign = 'left';
  for (const missao of missionsToDraw) {
    drawHeartOutline(ctx, leftMargin, currentY - 16, count >= 6 ? 20 : 22, theme.accent);

    ctx.fillStyle = theme.text;
    ctx.font = `500 ${missionFontSize}px "Cormorant Garamond", Georgia, serif`;
    const lines = wrapTextLines(ctx, missao.titulo, maxTextWidth);

    lines.slice(0, 2).forEach((line, lineIdx) => {
      ctx.fillText(line, leftMargin + 42, currentY + lineIdx * lineAdvance);
    });

    currentY += lines.length > 1 ? doubleStep : singleStep;
  }

  // Área inferior com QR Code nítido
  const targetUrl = `${originUrl}/m/${data.cartao.codigo}`;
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

  const qrSize = 260;
  const qrX = width / 2 - qrSize / 2;
  const qrY = height - 455;

  // Moldura branca limpa ao redor do QR Code
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 2;
  ctx.fillRect(qrX - 18, qrY - 18, qrSize + 36, qrSize + 36);
  ctx.strokeRect(qrX - 18, qrY - 18, qrSize + 36, qrSize + 36);
  ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

  // Instruções abaixo do QR Code
  ctx.textAlign = 'center';
  ctx.fillStyle = theme.text;
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('ESCANEIE COM A CÂMERA DO CELULAR', width / 2, qrY + qrSize + 58);

  ctx.fillStyle = theme.muted;
  ctx.font = '500 21px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    `Sem aplicativo, sem cadastro · Código: ${data.cartao.codigo}`,
    width / 2,
    qrY + qrSize + 96
  );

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
  style: CardDesignStyle
): Promise<void> {
  const blob = await renderCardToHighResPngBlob(data, nomesNoivos, dataCasamento, style);
  const num = String(data.cartao.numero_agente).padStart(2, '0');
  saveAs(blob, `cartao-agente-${num}-${data.cartao.codigo}.png`);
}

export async function downloadAllCardsPngZip(
  cards: PrintableCardData[],
  nomesNoivos: string,
  dataCasamento: string,
  style: CardDesignStyle,
  onProgress?: (done: number, total: number) => void
): Promise<void> {
  if (cards.length === 0) return;
  const zip = new JSZip();
  const folder = zip.folder('cartoes-cricut-png') ?? zip;

  for (let i = 0; i < cards.length; i += 1) {
    const item = cards[i];
    const blob = await renderCardToHighResPngBlob(item, nomesNoivos, dataCasamento, style);
    const num = String(item.cartao.numero_agente).padStart(3, '0');
    folder.file(`agente-${num}-${item.cartao.codigo}.png`, blob);
    onProgress?.(i + 1, cards.length);
    if (i % 5 === 4) {
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  const out = await zip.generateAsync({ type: 'blob' });
  saveAs(out, 'cartoes-missao-casamento-cricut-png.zip');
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
  originUrl = window.location.origin
): Promise<void> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  // A5 300 DPI aproximado (1748 x 2480 px)
  const width = 1480;
  const height = 2100;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D não disponível.');

  const paletteMap: Record<
    CardDesignStyle,
    { bg: string; border: string; accent: string; text: string; muted: string; qrFg: string }
  > = {
    botanico: { bg: '#FDF9FA', border: '#E5CED5', accent: '#B86B77', text: '#2D2628', muted: '#7A6B70', qrFg: '#2D2628' },
    minimalista: { bg: '#FFFFFF', border: '#F0E4E8', accent: '#B86B77', text: '#2D2628', muted: '#7A6B70', qrFg: '#2D2628' },
    campestre: { bg: '#FFFDFD', border: '#ECD7DE', accent: '#9E5561', text: '#2D2628', muted: '#7A6B70', qrFg: '#2D2628' },
    bordo: { bg: '#FDF9F5', border: '#8D3B3B', accent: '#8D3B3B', text: '#2C2C2A', muted: '#7A766E', qrFg: '#2C2C2A' },
    kraft: { bg: '#EFE4CE', border: '#C9B38C', accent: '#A96144', text: '#3A3129', muted: '#756657', qrFg: '#3A3129' },
  };
  const theme = paletteMap[style];

  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, width, height);

  if (style === 'bordo') {
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 4;
    const pad = 64;
    const step = 42;
    ctx.beginPath();
    for (let x = pad; x <= width - pad; x += step) ctx.arc(x, pad, step / 2, Math.PI, 0, false);
    for (let y = pad; y <= height - pad; y += step) ctx.arc(width - pad, y, step / 2, -Math.PI / 2, Math.PI / 2, false);
    for (let x = width - pad; x >= pad; x -= step) ctx.arc(x, height - pad, step / 2, 0, Math.PI, false);
    for (let y = height - pad; y >= pad; y -= step) ctx.arc(pad, y, step / 2, Math.PI / 2, -Math.PI / 2, false);
    ctx.stroke();
    drawHeartOutline(ctx, width / 2, 132, 42, theme.accent, theme.accent);
  } else {
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 3;
    ctx.strokeRect(58, 58, width - 116, height - 116);
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(78, 78, width - 156, height - 156);
    ctx.globalAlpha = 1;

    if (style === 'botanico') {
      drawOliveSprig(ctx, 110, 260, 0.25, 1.75, theme.accent);
      drawOliveSprig(ctx, width - 110, height - 250, Math.PI + 0.25, 1.75, theme.accent);
    } else if (style === 'campestre') {
      drawOliveSprig(ctx, 150, 210, 0.75, 1.45, theme.accent);
      drawOliveSprig(ctx, width - 150, 210, 2.35, 1.45, theme.accent);
    } else if (style === 'kraft') {
      drawOliveSprig(ctx, width - 135, 290, 2.55, 2.1, theme.accent);
      drawOliveSprig(ctx, 135, height - 220, -0.5, 1.65, theme.accent);
    }
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = theme.muted;
  ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(options.eyebrow, width / 2, 240);

  ctx.fillStyle = theme.text;
  ctx.font = 'italic 500 116px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(options.title, width / 2, 370);

  ctx.fillStyle = theme.accent;
  ctx.font = '500 44px "Cormorant Garamond", Georgia, serif';
  const coupleLine = dataCasamento ? `${nomesNoivos}  ·  ${dataCasamento}` : nomesNoivos;
  ctx.fillText(coupleLine, width / 2, 442);

  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 170, 495);
  ctx.lineTo(width / 2 + 170, 495);
  ctx.stroke();

  ctx.fillStyle = theme.muted;
  ctx.font = '400 30px "Plus Jakarta Sans", sans-serif';
  const subLines = wrapTextLines(ctx, options.subtitle, width - 280);
  subLines.slice(0, 3).forEach((line, i) => {
    ctx.fillText(line, width / 2, 570 + i * 44);
  });

  const targetUrl = `${originUrl}${options.route}`;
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
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 2.5;
  ctx.fillRect(qrX - 28, qrY - 28, qrSize + 56, qrSize + 56);
  ctx.strokeRect(qrX - 28, qrY - 28, qrSize + 56, qrSize + 56);
  ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

  ctx.fillStyle = theme.text;
  ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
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
  const slug = options.route.replace(/\//g, '') || 'mesa';
  saveAs(blob, `display-mesa-A5-${slug}.png`);
}

export async function downloadFavorTagPng(
  nomesNoivos: string,
  shape: 'redonda' | 'retangular',
  style: CardDesignStyle = 'botanico',
  originUrl = window.location.origin
): Promise<void> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const isRound = shape === 'redonda';
  // ~300 DPI: Redonda 5.5cm = 650x650px | Retangular 5x7cm = 590x826px
  const width = isRound ? 680 : 620;
  const height = isRound ? 680 : 860;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D não disponível.');

  const paletteMap: Record<
    CardDesignStyle,
    { bg: string; border: string; accent: string; text: string; muted: string; qrFg: string }
  > = {
    botanico: { bg: '#FDF9FA', border: '#E5CED5', accent: '#B86B77', text: '#2D2628', muted: '#7A6B70', qrFg: '#2D2628' },
    minimalista: { bg: '#FFFFFF', border: '#F0E4E8', accent: '#B86B77', text: '#2D2628', muted: '#7A6B70', qrFg: '#2D2628' },
    campestre: { bg: '#FFFDFD', border: '#ECD7DE', accent: '#9E5561', text: '#2D2628', muted: '#7A6B70', qrFg: '#2D2628' },
    bordo: { bg: '#FDF9F5', border: '#8D3B3B', accent: '#8D3B3B', text: '#2C2C2A', muted: '#7A766E', qrFg: '#2C2C2A' },
    kraft: { bg: '#EFE4CE', border: '#C9B38C', accent: '#A96144', text: '#3A3129', muted: '#756657', qrFg: '#3A3129' },
  };
  const theme = paletteMap[style];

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
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, width - 36, height - 36);
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(30, 30, width - 60, height - 60);
    ctx.globalAlpha = 1;
  }

  // Marcação sutil do furinho no topo
  ctx.beginPath();
  ctx.arc(width / 2, isRound ? 56 : 64, 11, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = theme.muted;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Coração + frase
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

  // QR Code apontando para /album
  const albumUrl = `${originUrl}/album`;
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
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 2;
  ctx.fillRect(qrX - 12, qrY - 12, qrSize + 24, qrSize + 24);
  ctx.strokeRect(qrX - 12, qrY - 12, qrSize + 24, qrSize + 24);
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
  saveAs(blob, `tag-lembrancinha-${shape}-cricut.png`);
}
