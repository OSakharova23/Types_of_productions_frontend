import { fetch } from '@tauri-apps/plugin-http';
import { API_ORIGIN } from './config';
import type { IProductionType } from '../modules/production_types_mock';

export interface NativeCatalogResponse {
  data: IProductionType[];
  total: number;
  page: number;
  limit: number;
  min_bound: number;
  max_bound: number;
  count_ms: number;
  page_ms: number;
  query_ms: number;
}

export async function listNative(query: {
  min_rate?: number;
  max_rate?: number;
  page: number;
  limit: number;
}): Promise<NativeCatalogResponse> {
  const params = new URLSearchParams({
    page: String(query.page),
    limit: String(query.limit),
  });
  if (query.min_rate !== undefined) params.set('min_rate', String(query.min_rate));
  if (query.max_rate !== undefined) params.set('max_rate', String(query.max_rate));

  const response = await fetch(`${API_ORIGIN}/api/production_types?${params}`);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);

  const result = await response.json() as NativeCatalogResponse;
  if (!Array.isArray(result.data) || !Number.isFinite(result.total)) {
    throw new Error('Сервер не поддерживает пагинацию');
  }
  return result;
}

// Лента получает одну карточку по существующему API независимо от страницы каталога.
export async function getNativeFeed(id?: number, next = false): Promise<IProductionType> {
  const params = new URLSearchParams();
  if (id !== undefined) params.set('id', String(id));
  if (next || id === undefined) params.set('next', 'true');

  const response = await fetch(`${API_ORIGIN}/api/production_types/feed?${params}`);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}
