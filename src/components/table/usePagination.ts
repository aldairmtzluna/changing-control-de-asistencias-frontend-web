import { useEffect, useMemo, useState } from 'react';

export const TABLE_PAGE_SIZE = 7;

type PaginationOptions = {
  pageSize?: number;
  /** Cambia este valor (búsqueda, pestaña, orden) para volver a la página 1. */
  resetKey?: unknown;
};

export function usePagination<T>(items: T[], options: PaginationOptions = {}) {
  const pageSize = options.pageSize ?? TABLE_PAGE_SIZE;
  const [page, setPage] = useState(1);

  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const currentPage = Math.min(page, totalPages);

  useEffect(() => {
    setPage(1);
  }, [options.resetKey]);

  useEffect(() => {
    setPage((previous) => Math.min(previous, totalPages));
  }, [totalPages]);

  const pageItems = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return items.slice(start, start + pageSize);
  }, [items, currentPage, pageSize]);

  const startIndex = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endIndex = Math.min(currentPage * pageSize, totalItems);

  return {
    page: currentPage,
    setPage,
    totalPages,
    pageItems,
    totalItems,
    startIndex,
    endIndex,
    pageSize,
  };
}
