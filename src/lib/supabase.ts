import { createClient } from '@supabase/supabase-js';
import type { ConfiguracaoCasamento } from '../types/database';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
// Normaliza a URL caso contenha /rest/v1/ no final, garantindo compatibilidade com Auth, REST e Storage.
const supabaseUrl = rawUrl.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    'Variáveis VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY não estão configuradas no .env.'
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export const BUCKET_MIDIAS = 'midias-casamento';

export const DEFAULT_CONFIG: ConfiguracaoCasamento = {
  id: 1,
  nomes_noivos: 'Vitória & Luis',
  data_casamento: '2026',
  pin_admin: '1234',
  permitir_album_convidados: true,
  permitir_videos: false,
};

export async function fetchWeddingConfig(): Promise<ConfiguracaoCasamento> {
  const { data, error } = await supabase
    .from('configuracoes_casamento')
    .select('*')
    .order('id', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (error || !data) {
    return DEFAULT_CONFIG;
  }

  return data as ConfiguracaoCasamento;
}

export async function uploadMediaToBucket(
  file: File | Blob,
  codigoCartao: string,
  extension: string
): Promise<string> {
  const safeCode = codigoCartao.replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase() || 'GERAL';
  const cleanExt = extension.replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'jpg';
  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const filePath = `${safeCode}/${uniqueSuffix}.${cleanExt}`;

  const { error: uploadError } = await supabase.storage
    .from(BUCKET_MIDIAS)
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type || (cleanExt === 'mp4' ? 'video/mp4' : 'image/jpeg'),
    });

  if (uploadError) {
    throw new Error(`Erro ao enviar mídia: ${uploadError.message}`);
  }

  const { data } = supabase.storage.from(BUCKET_MIDIAS).getPublicUrl(filePath);
  return data.publicUrl;
}

export function extractStoragePathFromUrl(publicUrl: string): string | null {
  try {
    const marker = `/object/public/${BUCKET_MIDIAS}/`;
    const idx = publicUrl.indexOf(marker);
    if (idx !== -1) {
      return decodeURIComponent(publicUrl.slice(idx + marker.length).split('?')[0]);
    }
    const url = new URL(publicUrl);
    const parts = url.pathname.split(`/${BUCKET_MIDIAS}/`);
    if (parts.length > 1) {
      return decodeURIComponent(parts[1]);
    }
  } catch {
    return null;
  }
  return null;
}

export async function deleteMediaFromBucket(publicUrl: string): Promise<void> {
  const path = extractStoragePathFromUrl(publicUrl);
  if (!path) return;

  const { error } = await supabase.storage.from(BUCKET_MIDIAS).remove([path]);
  if (error) {
    console.warn('Não foi possível remover o arquivo do Storage:', error.message);
  }
}
