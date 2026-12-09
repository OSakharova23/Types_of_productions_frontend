import { useState, type FormEvent } from 'react';
import { Pagination as BootstrapPagination } from 'react-bootstrap';

interface Props {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  disabled?: boolean;
}

export const Pagination = ({ currentPage, totalPages, onPageChange, disabled }: Props) => {
  const [pageInput, setPageInput] = useState('');
  const targetPage = Number(pageInput);
  const validPage = /^\d+$/.test(pageInput.trim()) && Number.isSafeInteger(targetPage)
    && targetPage >= 1 && targetPage <= totalPages;

  const handleJump = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (disabled || !validPage) return;
    onPageChange(targetPage);
    setPageInput('');
  };

  if (totalPages <= 1) return null;

  const from = Math.max(1, currentPage - 2);
  const to = Math.min(totalPages, currentPage + 2);

  return (
    <nav aria-label="Страницы каталога">
      <BootstrapPagination size="sm" className="catalog-pagination">
        <BootstrapPagination.Item disabled={disabled || currentPage === 1}
          onClick={() => onPageChange(1)}>ПЕРВАЯ</BootstrapPagination.Item>
        <BootstrapPagination.Item disabled={disabled || currentPage === 1}
          onClick={() => onPageChange(currentPage - 1)}>НАЗАД</BootstrapPagination.Item>
        {from > 1 && <BootstrapPagination.Item disabled>…</BootstrapPagination.Item>}
        {Array.from({ length: to - from + 1 }, (_, index) => from + index).map(page => (
          <BootstrapPagination.Item key={page} active={currentPage === page} activeLabel=""
            disabled={disabled} onClick={() => onPageChange(page)}>
            {page}
          </BootstrapPagination.Item>
        ))}
        {to < totalPages && <BootstrapPagination.Item disabled>…</BootstrapPagination.Item>}
        <BootstrapPagination.Item disabled={disabled || currentPage === totalPages}
          onClick={() => onPageChange(currentPage + 1)}>ДАЛЕЕ</BootstrapPagination.Item>
        <BootstrapPagination.Item disabled={disabled || currentPage === totalPages}
          onClick={() => onPageChange(totalPages)}>ПОСЛЕДНЯЯ ({totalPages})</BootstrapPagination.Item>
      </BootstrapPagination>
      <form className="catalog-page-jump" onSubmit={handleJump}>
        <label htmlFor="catalog-page-input">Перейти на страницу:</label>
        <input
          id="catalog-page-input"
          className="catalog-page-input"
          type="number"
          inputMode="numeric"
          min={1}
          max={totalPages}
          step={1}
          placeholder={String(currentPage)}
          value={pageInput}
          onChange={event => setPageInput(event.target.value)}
          disabled={disabled}
          required
        />
        <button className="catalog-page-go" type="submit" disabled={disabled || !validPage}>
          ПЕРЕЙТИ
        </button>
      </form>
    </nav>
  );
};
