import { useEffect, useRef, useState } from 'react';
import { Palette, Sun, Moon, Check } from 'lucide-react';
import {
  ACCENT_OPTIONS,
  ThemeAccent,
  ThemeMode,
  ThemePreference,
} from '../hooks/useTheme';

interface Props {
  theme: ThemePreference;
  onChangeMode: (mode: ThemeMode) => void;
  onChangeAccent: (accent: ThemeAccent) => void;
}

export function ThemePicker({ theme, onChangeMode, onChangeAccent }: Props) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const currentSwatch =
    ACCENT_OPTIONS.find((o) => o.id === theme.accent)?.swatch || '#f59e0b';

  return (
    <div ref={wrapperRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="เปลี่ยนธีมและโทนสี"
        aria-expanded={open}
        title="เปลี่ยนธีมและโทนสี"
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Palette className="w-3.5 h-3.5 shrink-0" />
        <span
          className="w-2.5 h-2.5 rounded-full shrink-0"
          style={{ backgroundColor: currentSwatch }}
        />
        <span className="hidden sm:inline">ธีมสี</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="ตั้งค่าธีมสี"
          className="absolute right-0 mt-2 w-60 rounded-xl bg-white border border-slate-200 shadow-xl p-4 space-y-4 z-50"
        >
          <div className="space-y-2">
            <p className="text-[11px] font-medium text-slate-500">โหมดหน้าจอ</p>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => onChangeMode('light')}
                className={`inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  theme.mode === 'light'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                สว่าง
              </button>
              <button
                type="button"
                onClick={() => onChangeMode('dark')}
                className={`inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  theme.mode === 'dark'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                มืด
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-medium text-slate-500">โทนสีหลัก</p>
            <div className="grid grid-cols-5 gap-2">
              {ACCENT_OPTIONS.map((opt) => {
                const selected = theme.accent === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeAccent(opt.id)}
                    title={opt.label}
                    aria-label={`โทนสี${opt.label}`}
                    className="flex flex-col items-center gap-1 cursor-pointer group"
                  >
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center transition-transform group-hover:scale-105 ${
                        selected ? 'ring-2 ring-offset-2 ring-slate-400' : ''
                      }`}
                      style={{ backgroundColor: opt.swatch }}
                    >
                      {selected && <Check className="w-3.5 h-3.5 text-white stroke-[3]" />}
                    </span>
                    <span
                      className={`text-[10px] ${
                        selected ? 'font-semibold text-slate-900' : 'text-slate-500'
                      }`}
                    >
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
