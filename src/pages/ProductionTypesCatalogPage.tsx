import { type FC, type SyntheticEvent, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import type { RootState, AppDispatch } from '../store';
import { setFilters, applyFilterFlag, fetchProductionTypes, setCurrentPage } from '../store/slices/productionTypesSlice';
import { ProductionTypesCard } from '../components/ProductionTypesCard';
import { ProductionTypesFilter } from '../components/ProductionTypesFilter';
import { Pagination } from '../components/Pagination';
import { Spinner } from 'react-bootstrap';

export const ProductionTypesCatalogPage: FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { minRate, maxRate, minBound, maxBound, items, loading, error,
    currentPage, totalPages, revision } = useSelector((state: RootState) => state.productionTypes);
  const isAuth = useSelector((state: RootState) => state.user.isAuth);
  useEffect(() => {
    const request = dispatch(fetchProductionTypes());
    return () => { request.abort(); };
  }, [dispatch, currentPage, revision, isAuth]);

  const handleSearch = (event: SyntheticEvent) => {
    event.preventDefault(); dispatch(applyFilterFlag());
  };
  return <div className="content-area content-area--scroll">
    <ProductionTypesFilter minRate={minRate} maxRate={maxRate} minBound={minBound} maxBound={maxBound}
      setMinRate={val => dispatch(setFilters({ minRate: val, maxRate }))}
      setMaxRate={val => dispatch(setFilters({ minRate, maxRate: val }))} onSearch={handleSearch} />
    {loading ? <div className="text-center mt-3"><Spinner animation="border" /></div> : error ?
      <p className="catalog-meta" role="alert">{error}</p> : items.length === 0 ?
      <p className="catalog-meta">По выбранному диапазону ничего не найдено.</p> :
      <div className="tile-grid">{items.map(item => <ProductionTypesCard key={item.production_id} item={item} />)}</div>}
    <Pagination currentPage={currentPage} totalPages={totalPages} disabled={loading} onPageChange={page => dispatch(setCurrentPage(page))} />
  </div>;
};
