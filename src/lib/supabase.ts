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
  data_casamento: '2028',
  pin_admin: '1234',
  pin_assessoria: '9999',
  pin_cerimonialista: '5678',
  pin_recepcao: '2222',
  pin_dj: '3333',
  permissoes_equipe: {
    dj: ['dj'],
    recepcao: ['recepcao'],
    cerimonialista: ['convidados', 'cartoes', 'moderacao', 'recepcao'],
  },
  permitir_album_convidados: true,
  permitir_videos: false,
  chave_pix: '',
  nome_titular_pix: 'Vitória & Luis',
  meta_gravata: 5000,
  orcamento_total: 50000,
  endereco_evento: '',
  link_maps: '',
  link_waze: '',
  dress_code: 'Esporte Fino',
  paleta_cores: ['#B86B77', '#F7E8EB', '#D4B2B8', '#2D2628'],
  contatos_uteis: [],
  wifi_nome: '',
  wifi_senha: '',
  nome_assessoria: 'Assessoria & Cerimonial',
  logo_url: '',
  contratante_nome: '',
  contratante_cpf: '',
  contratante_endereco: '',
  valor_assessoria: 0,
  forma_pagamento: '',
  clausulas_extras: '',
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

  return {
    ...DEFAULT_CONFIG,
    ...(data as Partial<ConfiguracaoCasamento>),
  } as ConfiguracaoCasamento;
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

  const fallbackContentType =
    cleanExt === 'mp4'
      ? 'video/mp4'
      : cleanExt === 'webm'
        ? 'audio/webm'
        : cleanExt === 'ogg'
          ? 'audio/ogg'
          : cleanExt === 'm4a' || cleanExt === 'mp3'
            ? 'audio/mp4'
            : 'image/jpeg';

  const { error: uploadError } = await supabase.storage
    .from(BUCKET_MIDIAS)
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type || fallbackContentType,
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

export function formatCurrencyBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number(value) || 0);
}

export function buildWhatsappUrl(phone: string, text?: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return '';
  const normalized = digits.startsWith('55') || digits.length > 11 ? digits : `55${digits}`;
  const query = text ? `?text=${encodeURIComponent(text)}` : '';
  return `https://wa.me/${normalized}${query}`;
}
