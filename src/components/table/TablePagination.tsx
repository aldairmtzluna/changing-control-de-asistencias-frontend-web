import { IconChevronLeft, IconChevronRight } from '../icons/Icons';
import { useI18n } from '../../i18n/I18nProvider';
import styles from './TablePagination.module.css';

type TablePaginationProps = {
  page: number;
  totalPages: number;
  totalItems: number;
  startIndex: number;
  endIndex: number;
  onPageChange: (page: number) => void;
};

type PageItem = number | 'ellipsis';

function pageItems(current: number, total: number): PageItem[] {
  if (total <= 1) return [1];

  const visible = new Set<number>([1, total]);
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  for (let page = start; page <= end; page += 1) visible.add(page);

  if (current <= 4) {
    for (let page = 2; page <= Math.min(5, total - 1); page += 1) visible.add(page);
  }
  if (current >= total - 3) {
    for (let page = Math.max(2, total - 4); page <= total - 1; page += 1) {
      visible.add(page);
    }
  }

  const sorted = [...visible].sort((a, b) => a - b);
  const result: PageItem[] = [];

  sorted.forEach((page, index) => {
    const previous = sorted[index - 1];
    if (previous !== undefined && page - previous > 1) result.push('ellipsis');
    result.push(page);
  });

  return result;
}

export function TablePagination({
  page,
  totalPages,
  totalItems,
  startIndex,
  endIndex,
  onPageChange,
}: TablePaginationProps) {
  const { t } = useI18n();
  const pages = pageItems(page, totalPages);

  return (
    <div className={styles.footer}>
      <span className={styles.summary}>
        {t('table.pagination.showing', {
          from: startIndex,
          to: endIndex,
          total: totalItems,
        })}
      </span>

      <nav className={styles.pager} aria-label={t('table.pagination.label')}>
        <button
          type="button"
          className={styles.arrow}
          title={t('table.pagination.previous')}
          aria-label={t('table.pagination.previous')}
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <IconChevronLeft size={14} />
        </button>

        {pages.map((item, index) =>
          item === 'ellipsis' ? (
            <span key={`ellipsis-${index}`} className={styles.ellipsis} aria-hidden="true">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              className={`${styles.pageButton} ${item === page ? styles.pageActive : ''}`}
              aria-label={t('table.pagination.page', { page: item })}
              aria-current={item === page ? 'page' : undefined}
              onClick={() => onPageChange(item)}
            >
              {item}
            </button>
          ),
        )}

        <button
          type="button"
          className={styles.arrow}
          title={t('table.pagination.next')}
          aria-label={t('table.pagination.next')}
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          <IconChevronRight size={14} />
        </button>
      </nav>
    </div>
  );
}
