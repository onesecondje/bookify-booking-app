import { useLayoutEffect, useRef } from 'react';
import { minutesPerHour } from './constants/working-time';
import type { WorkingTimeColumnProps } from './types/schedule-forms.types';

export function WorkingTimeColumn({
  label,
  first,
  last,
  selected,
  onSelect,
  getOptionLabel,
}: WorkingTimeColumnProps) {
  const listRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const list = listRef.current;
    const current = list?.querySelector<HTMLElement>('[tabindex="0"]');
    if (list && current) {
      list.scrollTop = Math.max(
        0,
        current.offsetTop - (list.clientHeight - current.offsetHeight) / 2,
      );
    }
  }, [first, selected]);

  return (
    <div className="grid min-w-0 gap-1">
      <span className="px-2 text-xs text-secondary">{label}</span>
      <div
        ref={listRef}
        role="group"
        aria-label={label}
        className="relative grid h-36 content-start gap-0.5 overflow-y-auto overscroll-contain [scrollbar-width:thin]"
      >
        {Array.from({ length: last - first + 1 }, (_, index) => {
          const value = first + index;
          return (
            <button
              key={value}
              type="button"
              aria-label={getOptionLabel?.(value)}
              aria-pressed={value === selected}
              tabIndex={value === selected ? 0 : -1}
              className="h-7 cursor-pointer rounded border-0 bg-transparent text-sm text-primary tabular-nums hover:bg-[var(--color-overlay-hover)] focus-visible:outline-2 focus-visible:-outline-offset-2 aria-pressed:bg-[var(--color-overlay-pressed)] aria-pressed:font-semibold"
              onClick={() => onSelect(value)}
              onKeyDown={(event) => {
                const button = event.currentTarget;
                let target: Element | null | undefined;
                switch (event.key) {
                  case 'ArrowUp':
                    target = button.previousElementSibling;
                    break;
                  case 'ArrowDown':
                    target = button.nextElementSibling;
                    break;
                  case 'Home':
                    target = button.parentElement?.firstElementChild;
                    break;
                  case 'End':
                    target = button.parentElement?.lastElementChild;
                    break;
                  default:
                    return;
                }
                event.preventDefault();
                if (target instanceof HTMLButtonElement) {
                  target.focus();
                }
              }}
            >
              {String(value % minutesPerHour).padStart(2, '0')}
            </button>
          );
        })}
      </div>
    </div>
  );
}
