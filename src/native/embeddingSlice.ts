import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
export interface CachedEmbedding { description: string; vector: number[] }
export const embeddingSlice = createSlice({
  name: 'productionTypesEmbeddings',
  initialState: {} as Record<string, CachedEmbedding>,
  reducers: {
    cacheEmbeddings(state, action: PayloadAction<Record<string, CachedEmbedding>>) {
      Object.assign(state, action.payload);
    },
  },
});
export const { cacheEmbeddings } = embeddingSlice.actions;
export default embeddingSlice.reducer;
