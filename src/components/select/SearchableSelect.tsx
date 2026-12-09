import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { createPortal } from 'react-dom';

import { IconCheck, IconChevronDown, IconSearch } from '../icons/Icons';
import { useI18n } from '../../i18n/I18nProvider';
import styles from './SearchableSelect.module.css';

export type SearchableSelectOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

type SearchableSelectProps = {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: SearchableSelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  disabled?: boolean;
  className?: string;
  ariaInvalid?: boolean;
  ariaLabel?: string;
};

type MenuPosition = {
  top: number;
  left: number;
  width: number;
  above: boolean;
};

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function SearchableSelect({
  id,
  value,
  onChange,
  options,
  placeholder,
  searchPlaceholder,
  emptyMessage,
  disabled = false,
  className = '',
  ariaInvalid = false,
  ariaLabel,
}: SearchableSelectProps) {
  const { t } = useI18n();
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [position, setPosition] = useState<MenuPosition | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const selected = options.find((option) => option.value === value);
  const filteredOptions = useMemo(() => {
    const term = normalize(query);
    if (!term) return options;
    return options.filter((option) => normalize(option.label).includes(term));
  }, [options, query]);

  useEffect(() => {
    if (!open) return;

    const frame = requestAnimationFrame(() => searchRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (menuRef.current?.contains(target)) return;
      if (triggerRef.current?.contains(target)) return;
      setOpen(false);
      setPosition(null);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setOpen(false);
      setPosition(null);
      requestAnimationFrame(() => triggerRef.current?.focus());
    };

    const onScroll = (event: Event) => {
      if (menuRef.current?.contains(event.target as Node)) return;
      setOpen(false);
      setPosition(null);
    };

    const onResize = () => {
      setOpen(false);
      setPosition(null);
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);

    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [open]);

  useEffect(() => {
    if (disabled && open) {
      setOpen(false);
      setPosition(null);
    }
  }, [disabled, open]);

  useEffect(() => {
    if (!open) return;
    const selectedIndex = filteredOptions.findIndex((option) => option.value === value);
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : filteredOptions.length > 0 ? 0 : -1);
    // Sólo se reposiciona al abrir; la búsqueda controla su propio índice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function updatePosition() {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const spaceBelow = window.innerHeight - rect.bottom;
    const estimatedHeight = 260;
    const above = spaceBelow < estimatedHeight && rect.top > spaceBelow;

    setPosition({
      top: above ? rect.top - 6 : rect.bottom + 6,
      left: rect.left,
      width: rect.width,
      above,
    });
  }

  function openMenu() {
    if (disabled) return;
    setQuery('');
    updatePosition();
    setOpen(true);
  }

  function closeMenu(focusTrigger = false) {
    setOpen(false);
    setPosition(null);
    if (focusTrigger) {
      requestAnimationFrame(() => triggerRef.current?.focus());
    }
  }

  function selectOption(option: SearchableSelectOption) {
    if (option.disabled) return;
    onChange(option.value);
    closeMenu(true);
  }

  function moveActive(delta: number) {
    if (filteredOptions.length === 0) return;
    setActiveIndex((previous) => {
      const next =
        (previous + delta + filteredOptions.length) % filteredOptions.length;
      requestAnimationFrame(() => {
        document
          .getElementById(`${listId}-option-${next}`)
          ?.scrollIntoView({ block: 'nearest' });
      });
      return next;
    });
  }

  function handleSearchKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveActive(1);
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      moveActive(-1);
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      const option = filteredOptions[activeIndex];
      if (option) selectOption(option);
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu(true);
    }
  }

  function handleSearchChange(next: string) {
    setQuery(next);
    setActiveIndex(0);
  }

  const triggerLabel = selected?.label ?? placeholder ?? t('common.search_select.placeholder');
  const emptyLabel =
    emptyMessage ??
    t(
      options.length === 0
        ? 'common.search_select.no_options'
        : 'common.search_select.no_results',
    );

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className={`${styles.trigger} ${className}`}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-invalid={ariaInvalid || undefined}
        aria-label={ariaLabel}
        onClick={() => {
          if (open) closeMenu();
          else openMenu();
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            if (!open) openMenu();
          }
        }}
      >
        <span className={`${styles.value} ${selected ? '' : styles.placeholder}`}>
          {triggerLabel}
        </span>
        <span className={`${styles.chevron} ${open ? styles.chevronOpen : ''}`}>
          <IconChevronDown size={14} />
        </span>
      </button>

      {open && position
        ? createPortal(
            <div
              ref={menuRef}
              className={`${styles.menu} ${position.above ? styles.menuAbove : ''}`}
              style={{
                top: position.top,
                left: position.left,
                width: position.width,
              }}
              role="dialog"
              aria-label={ariaLabel ?? triggerLabel}
            >
              <div className={styles.searchRow}>
                <IconSearch size={14} />
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(event) => handleSearchChange(event.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  placeholder={searchPlaceholder ?? t('common.search_select.search')}
                  aria-label={searchPlaceholder ?? t('common.search_select.search')}
                  role="combobox"
                  aria-expanded="true"
                  aria-controls={listId}
                  aria-activedescendant={
                    activeIndex >= 0 ? `${listId}-option-${activeIndex}` : undefined
                  }
                />
              </div>

              <div id={listId} className={styles.options} role="listbox">
                {filteredOptions.length === 0 ? (
                  <div className={styles.empty}>{emptyLabel}</div>
                ) : (
                  filteredOptions.map((option, index) => (
                    <button
                      key={option.value}
                      id={`${listId}-option-${index}`}
                      type="button"
                      role="option"
                      aria-selected={option.value === value}
                      className={`${styles.option} ${
                        index === activeIndex ? styles.optionActive : ''
                      } ${option.value === value ? styles.optionSelected : ''}`}
                      disabled={option.disabled}
                      onMouseDown={(event) => event.preventDefault()}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => selectOption(option)}
                    >
                      <span className={styles.optionLabel}>{option.label}</span>
                      {option.value === value ? (
                        <span className={styles.optionCheck} aria-hidden="true">
                          <IconCheck size={13} />
                        </span>
                      ) : null}
                    </button>
                  ))
                )}
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
