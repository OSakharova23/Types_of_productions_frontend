import { api, isMockMode } from '.';
import { PRODUCTION_TYPES_MOCK, type IProductionType } from '../modules/production_types_mock';

export interface FeedItem extends IProductionType {
  batch_id: string | null;
  position: number | null;
  batch_size: number | null;
  is_authenticated: boolean;
}
const inFlight = new Map<number, Promise<FeedItem>>();
const mock = PRODUCTION_TYPES_MOCK.filter(item => item.status === 'published');
let mockPosition = 0;
function mockFeed(auth: number, id?: number): FeedItem {
  const item = id === undefined ? mock[mockPosition] : mock.find(i => i.production_id === id);
  if (!item) throw new Error('Услуга не найдена');
  return { ...item, batch_id: id === undefined ? 'mock' : null,
    position: id === undefined ? mockPosition + 1 : null,
    batch_size: id === undefined ? mock.length : null, is_authenticated: auth === 1 };
}
// StrictMode and the layout/feed page share the same initialization request.
export function getCurrentFeed(auth: number): Promise<FeedItem> {
  const existing = inFlight.get(auth);
  if (existing) return existing;
  const request = (isMockMode ? Promise.resolve().then(() => mockFeed(auth)) :
    api.api.productionTypesControllerGetFeed({}).then(response => response.data))
    .finally(() => inFlight.delete(auth));
  inFlight.set(auth, request);
  return request;
}
export async function getFeedDetails(id: number, auth: number): Promise<FeedItem> {
  if (isMockMode) return mockFeed(auth, id);
  return (await api.api.productionTypesControllerGetFeed({ id })).data;
}
export async function getNextFeed(item: FeedItem, auth: number): Promise<FeedItem> {
  if (item.batch_id === null || item.position === null) return getCurrentFeed(auth);
  if (isMockMode) { mockPosition = (mockPosition + 1) % mock.length; return mockFeed(auth); }
  return (await api.api.productionTypesControllerGetFeed({ next: true,
    batch_id: item.batch_id, position: item.position })).data;
}
