import { type FC, type SyntheticEvent, useEffect, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import type { RootState, AppDispatch } from '../store';
import { setFilters, applyFilterFlag, fetchProductionTypes } from '../store/slices/productionTypesSlice';
import { ProductionTypesCard } from '../components/ProductionTypesCard';
import { ProductionTypesFilter } from '../components/ProductionTypesFilter';
import { Spinner } from 'react-bootstrap';
import { IS_TAURI } from '../native/config';
import { ProductionTypesImageSearch } from '../components/ProductionTypesImageSearch';

export const ProductionTypesCatalogPage: FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { minRate, maxRate, minBound, maxBound, items, loading, error, hasAppliedFilter } = useSelector((state: RootState) => state.productionTypes);
  const [scores, setScores] = useState<Record<number, number> | null>(null);
  const visible = scores ? items.filter(i => (scores[i.production_id] ?? -1) >= 0).sort((a,b) => scores[b.production_id] - scores[a.production_id]) : items;
  const [revision, setRevision] = useState(0);
  useEffect(() => { dispatch(fetchProductionTypes(undefined)); }, [dispatch]);
  const reset = () => { setScores(null); setRevision(r => r + 1); };
  const handleSearch = (e: SyntheticEvent) => {
    e.preventDefault(); reset();
    dispatch(applyFilterFlag());
    dispatch(fetchProductionTypes({ min_rate: minRate, max_rate: maxRate }));
  };
  return (
    <div className="content-area content-area--scroll">
      <ProductionTypesFilter minRate={minRate} maxRate={maxRate} minBound={minBound} maxBound={maxBound}
        setMinRate={val => dispatch(setFilters({ minRate: val, maxRate }))}
        setMaxRate={val => dispatch(setFilters({ minRate, maxRate: val }))} onSearch={handleSearch} />
      {IS_TAURI && !loading && !error && <ProductionTypesImageSearch key={revision} items={items} onResults={setScores} onReset={() => { reset(); dispatch(fetchProductionTypes(hasAppliedFilter ? { min_rate: minRate, max_rate: maxRate } : undefined)); }} />}
      {error && <p className="ai-message">{error}</p>}
      {loading ? <div style={{ display: 'flex', justifyContent: 'center', marginTop: '20px' }}><Spinner animation="border" /></div> : (
        <div className="tile-grid">
          {visible.map(item => <ProductionTypesCard key={item.production_id} item={item} similarity={scores?.[item.production_id]} />)}
        </div>
      )}
      {!loading && !error && visible.length === 0 && <p className="ai-message">Ничего не найдено</p>}
    </div>
  );
};
