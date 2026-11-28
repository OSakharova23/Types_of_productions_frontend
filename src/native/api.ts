import { fetch } from '@tauri-apps/plugin-http';
import { API_ORIGIN } from './config';
import type { IProductionType } from '../modules/production_types_mock';
export async function listNative(query: { min_rate?: number; max_rate?: number }): Promise<IProductionType[]> {
  const params = new URLSearchParams();
  if (query.min_rate !== undefined) params.set('min_rate', String(query.min_rate));
  if (query.max_rate !== undefined) params.set('max_rate', String(query.max_rate));
  const response = await fetch(`${API_ORIGIN}/api/production_types?${params}`);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}
