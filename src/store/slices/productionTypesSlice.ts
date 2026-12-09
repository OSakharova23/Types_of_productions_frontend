import { createSlice, createAsyncThunk, type PayloadAction } from '@reduxjs/toolkit';
import { api, isMockMode } from '../../api';
import { PRODUCTION_TYPES_MOCK, type IProductionType } from '../../modules/production_types_mock';

export const PAGE_SIZE = 10;
const mock = PRODUCTION_TYPES_MOCK.filter(item => item.status === 'published');
const mockRates = mock.map(item => item.production_output_rate ?? 0);
const mockMin = Math.min(...mockRates);
const mockMax = Math.max(...mockRates);

interface CatalogResponse {
  data: IProductionType[];
  total: number;
  min_bound: number;
  max_bound: number;
  query_ms: number;
  count_ms: number;
  page_ms: number;
}

export const fetchProductionTypes = createAsyncThunk<CatalogResponse, void, { state: { productionTypes: CatalogState } }>(
  'productionTypes/fetchList', async (_, { getState, signal }) => {
    const { currentPage, appliedMin, appliedMax } = getState().productionTypes;
    if (isMockMode) {
      const filtered = mock.filter(item => appliedMin === null || appliedMax === null ||
        ((item.production_output_rate ?? 0) >= appliedMin && (item.production_output_rate ?? 0) <= appliedMax));
      return { data: filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
        total: filtered.length, min_bound: mockMin, max_bound: mockMax,
        query_ms: 0, count_ms: 0, page_ms: 0 };
    }
    const response = await api.api.productionTypesControllerGetList({
      min_rate: appliedMin ?? undefined, max_rate: appliedMax ?? undefined,
      page: currentPage, limit: PAGE_SIZE,
    }, { signal });
    return response.data;
  }
);

export const toggleLikeThunk = createAsyncThunk(
  'productionTypes/toggleLike', async ({ id, action }: { id: number; action: number }) => {
    if (!isMockMode) await api.api.productionTypesControllerHandleLike(id, { action });
    return { id, action };
  }
);
export const deleteProductionThunk = createAsyncThunk('productionTypes/delete', async (id: number) => {
  if (!isMockMode) await api.api.productionTypesControllerDeleteService(id);
  return id;
});

interface CatalogState {
  minBound: number; maxBound: number; minRate: number; maxRate: number;
  appliedMin: number | null; appliedMax: number | null;
  items: IProductionType[]; loading: boolean; error: string | null;
  currentPage: number; totalPages: number; total: number;
  queryMs: number; countMs: number; pageMs: number;
  requestId: string | null; revision: number;
}
const initialState: CatalogState = {
  minBound: mockMin, maxBound: mockMax, minRate: mockMin, maxRate: mockMax,
  appliedMin: null, appliedMax: null, items: [], loading: false, error: null,
  currentPage: 1, totalPages: 0, total: 0, queryMs: 0, countMs: 0, pageMs: 0,
  requestId: null, revision: 0,
};
const productionTypesSlice = createSlice({
  name: 'productionTypes', initialState,
  reducers: {
    setFilters(state, action: PayloadAction<{ minRate: number; maxRate: number }>) {
      state.minRate = action.payload.minRate; state.maxRate = action.payload.maxRate;
    },
    applyFilterFlag(state) {
      state.appliedMin = state.minRate; state.appliedMax = state.maxRate;
      state.currentPage = 1; state.revision++;
    },
    resetFilters(state) {
      state.appliedMin = null; state.appliedMax = null;
      state.minRate = state.minBound; state.maxRate = state.maxBound;
      state.currentPage = 1; state.revision++;
    },
    setCurrentPage(state, action: PayloadAction<number>) {
      state.currentPage = Math.max(1, Math.min(action.payload, state.totalPages || 1));
    },
  },
  extraReducers: builder => {
    builder.addCase(fetchProductionTypes.pending, (state, action) => {
      state.loading = true; state.error = null; state.requestId = action.meta.requestId;
    }).addCase(fetchProductionTypes.fulfilled, (state, action) => {
      if (state.requestId !== action.meta.requestId) return;
      const payload = action.payload;
      state.loading = false; state.items = payload.data; state.total = payload.total;
      state.totalPages = Math.ceil(payload.total / PAGE_SIZE);
      if (state.currentPage > Math.max(1, state.totalPages)) state.currentPage = Math.max(1, state.totalPages);
      state.minBound = payload.min_bound; state.maxBound = payload.max_bound;
      if (state.appliedMin === null) {
        state.minRate = state.minBound; state.maxRate = state.maxBound;
      }
      state.queryMs = payload.query_ms; state.countMs = payload.count_ms; state.pageMs = payload.page_ms;
    }).addCase(fetchProductionTypes.rejected, (state, action) => {
      if (state.requestId !== action.meta.requestId) return;
      state.loading = false;
      if (!action.meta.aborted) { state.error = 'Не удалось загрузить каталог. Проверьте бэкенд.'; state.items = []; }
    }).addCase(toggleLikeThunk.fulfilled, (state, action) => {
      const item = state.items.find(i => i.production_id === action.payload.id);
      if (item && item.is_liked !== action.payload.action) {
        item.is_liked = action.payload.action;
        item.likes_count += action.payload.action === 1 ? 1 : -1;
      }
    }).addCase(deleteProductionThunk.fulfilled, (state, action) => {
      state.items = state.items.filter(i => i.production_id !== action.payload);
      state.revision++;
    });
  },
});
export const { setFilters, applyFilterFlag, resetFilters, setCurrentPage } = productionTypesSlice.actions;
export default productionTypesSlice.reducer;
