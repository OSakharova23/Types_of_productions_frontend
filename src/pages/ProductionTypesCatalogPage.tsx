import { type FC, type SyntheticEvent, useEffect, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import type { RootState, AppDispatch } from '../store';
import {
  setFilters,
  applyFilterFlag,
  fetchProductionTypes,
  setCurrentPage,
  refreshCatalog,
} from '../store/slices/productionTypesSlice';
import { ProductionTypesCard } from '../components/ProductionTypesCard';
import { ProductionTypesFilter } from '../components/ProductionTypesFilter';
import { Pagination } from '../components/Pagination';
import { Spinner } from 'react-bootstrap';
import { IS_TAURI } from '../native/config';
import { ProductionTypesImageSearch } from '../components/ProductionTypesImageSearch';

export const ProductionTypesCatalogPage: FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const {
    minRate, maxRate, minBound, maxBound, items, loading, error,
    currentPage, totalPages, revision,
  } = useSelector((state: RootState) => state.productionTypes);
  const isAuth = useSelector((state: RootState) => state.user.isAuth);

  const [scores, setScores] = useState<Record<number, number> | null>(null);

  // items — только карточки текущей страницы, уже прошедшие числовой фильтр.
  const visible = scores !== null
    ? items.filter(item => scores[item.production_id] !== undefined)
        .sort((a, b) => scores[b.production_id] - scores[a.production_id])
    : items;

  useEffect(() => {
    const request = dispatch(fetchProductionTypes());
    return () => { request.abort(); };
  }, [dispatch, currentPage, revision, isAuth]);

  const handleSearch = (event: SyntheticEvent) => {
    event.preventDefault();
    setScores(null);
    dispatch(applyFilterFlag());
  };

  const handlePageChange = (page: number) => {
    if (page === currentPage || loading) return;
    setScores(null);
    dispatch(setCurrentPage(page));
  };

  const reset = () => {
    setScores(null);
    dispatch(refreshCatalog());
  };

  return (
    <div className="content-area content-area--scroll">
      <ProductionTypesFilter
        minRate={minRate} maxRate={maxRate} minBound={minBound} maxBound={maxBound}
        setMinRate={val => dispatch(setFilters({ minRate: val, maxRate }))}
        setMaxRate={val => dispatch(setFilters({ minRate, maxRate: val }))}
        onSearch={handleSearch}
      />

      {IS_TAURI && (
        <Pagination currentPage={currentPage} totalPages={totalPages}
          disabled={loading} onPageChange={handlePageChange} />
      )}

      {IS_TAURI && !loading && !error && (
        <ProductionTypesImageSearch
          key={`${currentPage}:${revision}`}
          items={items}
          onResults={setScores}
          onReset={reset}
        />
      )}

      {error && <p className="ai-message" role="alert">{error}</p>}
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '20px' }}>
          <Spinner animation="border" />
        </div>
      ) : (
        <div className="tile-grid">
          {visible.map(item => (
            <ProductionTypesCard key={item.production_id} item={item}
              similarity={scores?.[item.production_id]} />
          ))}
        </div>
      )}

      {!loading && !error && visible.length === 0 && (
        <p className="ai-message">Ничего не найдено</p>
      )}
    </div>
  );
};
