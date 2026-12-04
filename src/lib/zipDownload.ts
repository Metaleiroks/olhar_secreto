import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import type { Envio } from '../types/database';

function sanitizeFilename(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function getExtensionFromUrl(url: string, tipo: Envio['tipo_midia']): string {
  try {
    const pathname = new URL(url).pathname;
    const match = pathname.match(/\.([a-zA-Z0-9]+)$/);
    if (match) return match[1].toLowerCase();
  } catch {
    // ignore URL parse error
  }
  return tipo === 'video' ? 'mp4' : 'jpg';
}

export async function downloadEnviosAsZip(
  envios: Envio[],
  zipFilename = 'nosso-album-missao-casamento.zip',
  onProgress?: (completed: number, total: number) => void
): Promise<void> {
  if (envios.length === 0) return;

  const zip = new JSZip();
  const folder = zip.folder('lembrancas-casamento') ?? zip;

  let completed = 0;
  const total = envios.length;

  await Promise.all(
    envios.map(async (envio, index) => {
      try {
        const response = await fetch(envio.url_midia);
        if (!response.ok) throw new Error('Falha ao baixar mídia');
        const blob = await response.blob();
        const ext = getExtensionFromUrl(envio.url_midia, envio.tipo_midia);
        const idxPrefix = String(index + 1).padStart(3, '0');
        const guestPart = sanitizeFilename(envio.nome_convidado || 'convidado');
        const missionPart = sanitizeFilename(envio.titulo_missao || 'lembranca');
        const filename = `${idxPrefix}_${guestPart}_${missionPart}.${ext}`;
        folder.file(filename, blob);
      } catch (err) {
        console.warn(`Não foi possível incluir ${envio.url_midia} no ZIP:`, err);
      } finally {
        completed += 1;
        onProgress?.(completed, total);
      }
    })
  );

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  saveAs(zipBlob, zipFilename);
}
