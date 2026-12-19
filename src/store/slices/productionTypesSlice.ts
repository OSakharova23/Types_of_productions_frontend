import { createSlice, createAsyncThunk, type PayloadAction } from '@reduxjs/toolkit';
import { IS_TAURI } from '../../native/config';
import { listNative } from '../../native/api';
import { api, isMockMode } from '../../api';
import { PRODUCTION_TYPES_MOCK, type IProductionType } from '../../modules/production_types_mock';

export const PAGE_SIZE = 10;

const mock = PRODUCTION_TYPES_MOCK.filter(item => item.status === 'published');

function calcRateBounds(list: IProductionType[]) {
  const rates = list
    .map(item => item.production_output_rate)
    .filter((rate): rate is number => typeof rate === 'number' && Number.isFinite(rate));

  if (!rates.length) return { minBound: 0, maxBound: 0 };
  return { minBound: Math.min(...rates), maxBound: Math.max(...rates) };
}

const mockBounds = calcRateBounds(mock);

interface CatalogResponse {
  data: IProductionType[];
  total: number;
  min_bound: number;
  max_bound: number;
}

interface CatalogState {
  minBound: number;
  maxBound: number;
  minRate: number;
  maxRate: number;
  appliedMin: number | null;
  appliedMax: number | null;
  items: IProductionType[];
  loading: boolean;
  error: string | null;
  currentPage: number;
  totalPages: number;
  total: number;
  requestId: string | null;
  revision: number;
}

const initialState: CatalogState = {
  ...mockBounds,
  minRate: mockBounds.minBound,
  maxRate: mockBounds.maxBound,
  appliedMin: null,
  appliedMax: null,
  items: [],
  loading: false,
  error: null,
  currentPage: 1,
  totalPages: 0,
  total: 0,
  requestId: null,
  revision: 0,
};

export const fetchProductionTypes = createAsyncThunk<
  CatalogResponse,
  void,
  { state: { productionTypes: CatalogState } }
>(
  'productionTypes/fetchList',
  async (_, { getState, signal }) => {
    const { currentPage, appliedMin, appliedMax, minBound, maxBound } =
      getState().productionTypes;

    const query = {
      min_rate: appliedMin ?? undefined,
      max_rate: appliedMax ?? undefined,
    };

    // В нативном приложении сервер возвращает только одну страницу.
    if (IS_TAURI) {
      return listNative({ ...query, page: currentPage, limit: PAGE_SIZE });
    }

    // Веб-режим сохраняет прежний API и возможность использовать mock-данные.
    const mockResponse = (): CatalogResponse => {
      const data = mock.filter(item =>
        (appliedMin === null || (item.production_output_rate ?? 0) >= appliedMin) &&
        (appliedMax === null || (item.production_output_rate ?? 0) <= appliedMax),
      );
      return {
        data,
        total: data.length,
        min_bound: mockBounds.minBound,
        max_bound: mockBounds.maxBound,
      };
    };

    if (isMockMode) return mockResponse();

    try {
      const response = await api.api.productionTypesControllerGetList(query, { signal });
      const data = response.data as IProductionType[];
      const bounds = calcRateBounds(data);
      return {
        data,
        total: data.length,
        min_bound: appliedMin === null ? bounds.minBound
          : data.length ? Math.min(minBound, bounds.minBound) : minBound,
        max_bound: appliedMax === null ? bounds.maxBound
          : data.length ? Math.max(maxBound, bounds.maxBound) : maxBound,
      };
    } catch (error) {
      if (signal.aborted) throw error;
      return mockResponse();
    }
  },
);

export const toggleLikeThunk = createAsyncThunk(
  'productionTypes/toggleLike',
  async ({ id, action }: { id: number; action: number }) => {
    if (!isMockMode) await api.api.productionTypesControllerHandleLike(id, { action });
    return { id, action };
  },
);

export const deleteProductionThunk = createAsyncThunk(
  'productionTypes/delete',
  async (id: number) => {
    if (!isMockMode) await api.api.productionTypesControllerDeleteService(id);
    return id;
  },
);

function invalidatePage(state: CatalogState) {
  // Не показываем прежнюю страницу и не даём запустить по ней новый поиск.
  state.requestId = null;
  state.loading = true;
  state.error = null;
  state.items = [];
}

const productionTypesSlice = createSlice({
  name: 'productionTypes',
  initialState,
  reducers: {
    setFilters(state, action: PayloadAction<{ minRate: number; maxRate: number }>) {
      state.minRate = action.payload.minRate;
      state.maxRate = action.payload.maxRate;
    },
    applyFilterFlag(state) {
      state.appliedMin = state.minRate;
      state.appliedMax = state.maxRate;
      state.currentPage = 1;
      state.revision++;
      invalidatePage(state);
    },
    resetFilters(state) {
      state.appliedMin = null;
      state.appliedMax = null;
      state.minRate = state.minBound;
      state.maxRate = state.maxBound;
      state.currentPage = 1;
      state.revision++;
    },
    setCurrentPage(state, action: PayloadAction<number>) {
      const page = Math.max(1, Math.min(action.payload, state.totalPages || 1));
      if (page === state.currentPage) return;
      state.currentPage = page;
      invalidatePage(state);
    },
    refreshCatalog(state) {
      state.revision++;
      invalidatePage(state);
    },
  },
  extraReducers: builder => {
    builder
      .addCase(fetchProductionTypes.pending, (state, action) => {
        state.loading = true;
        state.error = null;
        state.requestId = action.meta.requestId;
      })
      .addCase(fetchProductionTypes.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        const payload = action.payload;
        state.total = payload.total;
        state.totalPages = IS_TAURI ? Math.ceil(payload.total / PAGE_SIZE) : 1;
        state.minBound = payload.min_bound;
        state.maxBound = payload.max_bound;

        if (state.appliedMin === null) {
          state.minRate = state.minBound;
          state.maxRate = state.maxBound;
        } else {
          state.minRate = Math.max(state.minBound, Math.min(state.minRate, state.maxBound));
          state.maxRate = Math.max(state.minBound, Math.min(state.maxRate, state.maxBound));
        }

        // Если записи удалили на сервере, автоматически перейти на последнюю доступную страницу.
        const lastPage = Math.max(1, state.totalPages);
        if (state.currentPage > lastPage) {
          state.currentPage = lastPage;
          invalidatePage(state);
          return;
        }

        state.loading = false;
        state.items = payload.data;
      })
      .addCase(fetchProductionTypes.rejected, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.loading = false;
        if (!action.meta.aborted) {
          state.error = IS_TAURI
            ? 'Не удалось загрузить каталог. Проверьте ZeroTier и обновлённый бэкенд.'
            : 'Не удалось загрузить каталог.';
          state.items = [];
        }
      })
      .addCase(toggleLikeThunk.fulfilled, (state, action) => {
        const item = state.items.find(i => i.production_id === action.payload.id);
        if (item && item.is_liked !== action.payload.action) {
          item.is_liked = action.payload.action;
          item.likes_count += action.payload.action === 1 ? 1 : -1;
        }
      })
      .addCase(deleteProductionThunk.fulfilled, (state, action) => {
        state.items = state.items.filter(i => i.production_id !== action.payload);
        state.revision++;
      });
  },
});

export const { setFilters, applyFilterFlag, resetFilters, setCurrentPage, refreshCatalog } =
  productionTypesSlice.actions;
export default productionTypesSlice.reducer;
