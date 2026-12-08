'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function pad2(num: number): string {
  return String(num).padStart(2, '0');
}

export function formatIsoToDisplay(iso?: string | null): string {
  if (!iso) return '';
  const match = iso.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return iso;
  return `${match[3]}-${match[2]}-${match[1]}`;
}

export function parseManualDobToIso(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let day: number;
  let month: number;
  let year: number;

  const dmy = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  const ymd = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);

  if (dmy) {
    day = Number(dmy[1]);
    month = Number(dmy[2]);
    year = Number(dmy[3]);
  } else if (ymd) {
    year = Number(ymd[1]);
    month = Number(ymd[2]);
    day = Number(ymd[3]);
  } else {
    return null;
  }

  const now = new Date();
  const currentYear = now.getFullYear();
  if (year < 1990 || year > currentYear || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const candidate = new Date(year, month - 1, day);
  if (
    candidate.getFullYear() !== year ||
    candidate.getMonth() !== month - 1 ||
    candidate.getDate() !== day
  ) {
    return null;
  }

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (candidate > today) {
    return null;
  }

  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function isValidPhoneInput(value: string): boolean {
  const digits = value.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

interface DateOfBirthInputProps {
  id?: string;
  value: string;
  onChange: (isoDate: string) => void;
  required?: boolean;
  placeholder?: string;
  className?: string;
}

export function DateOfBirthInput({
  id,
  value,
  onChange,
  required = false,
  placeholder = 'DD-MM-YYYY',
  className,
}: DateOfBirthInputProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const lastPropValueRef = useRef(value);
  const [textValue, setTextValue] = useState(() => formatIsoToDisplay(value));
  const [open, setOpen] = useState(false);

  const today = useMemo(() => new Date(), []);
  const currentYear = today.getFullYear();

  const [viewYear, setViewYear] = useState<number>(() => {
    const parsed = parseManualDobToIso(value);
    return parsed ? Number(parsed.slice(0, 4)) : currentYear - 6;
  });
  const [viewMonth, setViewMonth] = useState<number>(() => {
    const parsed = parseManualDobToIso(value);
    return parsed ? Number(parsed.slice(5, 7)) - 1 : today.getMonth();
  });

  useEffect(() => {
    const prevProp = lastPropValueRef.current;
    lastPropValueRef.current = value;

    if (value) {
      const formatted = formatIsoToDisplay(value);
      setTextValue(formatted);
      const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (match) {
        setViewYear(Number(match[1]));
        setViewMonth(Number(match[2]) - 1);
      }
    } else if (prevProp !== '') {
      setTextValue('');
    }
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [open]);

  const handleTextChange = (rawInput: string) => {
    // Auto-insert dashes when typing digits cleanly, while allowing backspace & slashes
    let next = rawInput;
    const isDeleting = next.length < textValue.length;
    if (!isDeleting && /^\d+$/.test(next)) {
      if (next.length === 2 || next.length === 5) {
        next = `${next}-`;
      }
    } else if (!isDeleting && /^\d{2}-\d{2}$/.test(next)) {
      next = `${next}-`;
    } else if (!isDeleting && /^\d{8}$/.test(next)) {
      next = `${next.slice(0, 2)}-${next.slice(2, 4)}-${next.slice(4, 8)}`;
    }

    if (next.length > 10) {
      next = next.slice(0, 10);
    }

    setTextValue(next);

    if (!next.trim()) {
      onChange('');
      return;
    }

    const parsedIso = parseManualDobToIso(next);
    if (parsedIso) {
      onChange(parsedIso);
      setViewYear(Number(parsedIso.slice(0, 4)));
      setViewMonth(Number(parsedIso.slice(5, 7)) - 1);
    } else {
      onChange('');
    }
  };

  const handleSelectDay = (day: number) => {
    const iso = `${viewYear}-${pad2(viewMonth + 1)}-${pad2(day)}`;
    setTextValue(formatIsoToDisplay(iso));
    onChange(iso);
    setOpen(false);
  };

  const yearOptions = useMemo(() => {
    const years: number[] = [];
    for (let y = currentYear; y >= 1990; y--) {
      years.push(y);
    }
    return years;
  }, [currentYear]);

  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<number | null> = [];
    for (let i = 0; i < firstDayOfMonth; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= totalDays; d++) {
      cells.push(d);
    }
    return cells;
  }, [viewYear, viewMonth]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      if (viewYear > 1990) {
        setViewYear((y) => y - 1);
        setViewMonth(11);
      }
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      if (viewYear < currentYear) {
        setViewYear((y) => y + 1);
        setViewMonth(0);
      }
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <div className="relative">
        <Input
          id={id}
          type="text"
          inputMode="numeric"
          placeholder={placeholder}
          value={textValue}
          onChange={(e) => handleTextChange(e.target.value)}
          required={required}
          className="pr-10"
        />
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-label="Select date of birth from calendar"
          title="Select from calendar"
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
        >
          <CalendarIcon className="w-4 h-4" />
        </button>
      </div>

      {open && (
        <div className="absolute right-0 top-full mt-1.5 z-50 w-72 rounded-xl border bg-background p-3 shadow-xl">
          <div className="flex items-center justify-between gap-1.5 mb-2.5">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-1.5 rounded-md border hover:bg-muted transition-colors"
              title="Previous Month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-1.5 flex-1 justify-center">
              <select
                value={viewMonth}
                onChange={(e) => setViewMonth(Number(e.target.value))}
                className="h-8 rounded-md border border-input bg-background px-2 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {MONTH_NAMES.map((mName, idx) => (
                  <option key={mName} value={idx}>
                    {mName}
                  </option>
                ))}
              </select>

              <select
                value={viewYear}
                onChange={(e) => setViewYear(Number(e.target.value))}
                className="h-8 rounded-md border border-input bg-background px-2 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleNextMonth}
              className="p-1.5 rounded-md border hover:bg-muted transition-colors"
              title="Next Month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center mb-1">
            {WEEKDAYS.map((dayName) => (
              <div
                key={dayName}
                className="text-[11px] font-medium text-muted-foreground py-1"
              >
                {dayName}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {calendarCells.map((day, idx) => {
              if (!day) {
                return <div key={`empty-${idx}`} className="h-8" />;
              }

              const cellDate = new Date(viewYear, viewMonth, day);
              const isFuture = cellDate > todayStart;
              const iso = `${viewYear}-${pad2(viewMonth + 1)}-${pad2(day)}`;
              const isSelected = value === iso;

              return (
                <button
                  key={iso}
                  type="button"
                  disabled={isFuture}
                  onClick={() => handleSelectDay(day)}
                  className={cn(
                    'h-8 w-full rounded-md text-xs font-medium transition-colors',
                    isSelected
                      ? 'bg-primary text-primary-foreground font-semibold'
                      : 'hover:bg-muted text-foreground',
                    isFuture && 'opacity-35 cursor-not-allowed hover:bg-transparent'
                  )}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
