import type { TipoMidia } from '../types/database';
import { deleteMediaFromBucket, supabase, uploadMediaToBucket } from './supabase';

const DB_NAME = 'missao_casamento_offline_db';
const DB_VERSION = 1;
const STORE_NAME = 'upload_queue';

export interface QueuedCaptureItem {
  id: string;
  cartaoId: number | string;
  codigoCartao: string;
  eventoId?: string | null;
  missaoId: number | string | null;
  tituloMissao: string;
  nomeConvidado: string;
  existingEnvioId?: number | string | null;
  existingUrl?: string | null;
  tipoMidia: TipoMidia;
  legenda: string | null;
  fileBlob: Blob;
  extension: string;
  createdAt: number;
}

function openQueueDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB indisponível neste navegador.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function enqueueOfflineCapture(
  item: Omit<QueuedCaptureItem, 'id' | 'createdAt'>
): Promise<QueuedCaptureItem> {
  const db = await openQueueDb();
  const fullItem: QueuedCaptureItem = {
    ...item,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: Date.now(),
  };

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(fullItem);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  db.close();
  return fullItem;
}

export async function getQueuedCaptures(
  codigoCartao?: string
): Promise<QueuedCaptureItem[]> {
  try {
    const db = await openQueueDb();
    const all = await new Promise<QueuedCaptureItem[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result ?? []) as QueuedCaptureItem[]);
      req.onerror = () => reject(req.error);
    });
    db.close();
    const filtered = codigoCartao
      ? all.filter(
          (i) => i.codigoCartao.toUpperCase() === codigoCartao.toUpperCase()
        )
      : all;
    return filtered.sort((a, b) => a.createdAt - b.createdAt);
  } catch {
    return [];
  }
}

export async function removeQueuedCapture(id: string): Promise<void> {
  try {
    const db = await openQueueDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // noop
  }
}

export function isLikelyNetworkError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    msg.includes('failed to fetch') ||
    msg.includes('network') ||
    msg.includes('fetch') ||
    msg.includes('timeout') ||
    msg.includes('offline')
  );
}

export async function uploadQueuedItem(item: QueuedCaptureItem): Promise<void> {
  const publicUrl = await uploadMediaToBucket(
    item.fileBlob,
    item.codigoCartao,
    item.extension
  );

  if (item.existingEnvioId) {
    const { error } = await supabase
      .from('envios')
      .update({
        url_midia: publicUrl,
        tipo_midia: item.tipoMidia,
        legenda: item.legenda,
        nome_convidado: item.nomeConvidado,
      })
      .eq('id', item.existingEnvioId);
    if (error) throw new Error(error.message);
    if (item.existingUrl) {
      await deleteMediaFromBucket(item.existingUrl);
    }
  } else {
    const { error } = await supabase.from('envios').insert({
      cartao_id: item.cartaoId,
      missao_id: item.missaoId,
      titulo_missao: item.tituloMissao,
      nome_convidado: item.nomeConvidado,
      url_midia: publicUrl,
      tipo_midia: item.tipoMidia,
      legenda: item.legenda,
      evento_id: item.eventoId ?? null,
    });
    if (error) throw new Error(error.message);
  }
}

export async function flushOfflineQueue(
  codigoCartao?: string
): Promise<{ sentCount: number; remainingCount: number }> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    const pending = await getQueuedCaptures(codigoCartao);
    return { sentCount: 0, remainingCount: pending.length };
  }

  const pending = await getQueuedCaptures(codigoCartao);
  let sentCount = 0;

  for (const item of pending) {
    try {
      await uploadQueuedItem(item);
      await removeQueuedCapture(item.id);
      sentCount += 1;
    } catch (err) {
      if (isLikelyNetworkError(err)) {
        break;
      }
      // Se for erro definitivo não relacionado a rede, descarta após log
      console.warn('Erro ao enviar item da fila offline:', err);
    }
  }

  const remaining = await getQueuedCaptures(codigoCartao);
  return { sentCount, remainingCount: remaining.length };
}
