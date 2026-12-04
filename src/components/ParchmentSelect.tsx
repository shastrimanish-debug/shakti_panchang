import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check, X } from 'lucide-react';

export interface ParchmentSelectOption {
  value: string;
  label: string;
  sublabel?: string;
}

interface ParchmentSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: ParchmentSelectOption[];
  placeholder?: string;
  title?: string;
  className?: string;
  compact?: boolean;
}

/**
 * Mobile & Android WebView-safe parchment dropdown picker.
 * Avoids the broken oversized white native HTML <select> dialog inside Capacitor Android WebView.
 */
export const ParchmentSelect: React.FC<ParchmentSelectProps> = ({
  value,
  onChange,
  options,
  placeholder = 'Select...',
  title,
  className = '',
  compact = false,
}) => {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const onBack = (e: Event) => {
      if (e.defaultPrevented) return;
      e.preventDefault();
      setOpen(false);
    };
    window.addEventListener('shakti-hardware-back', onBack, true);
    return () => window.removeEventListener('shakti-hardware-back', onBack, true);
  }, [open]);

  const modal = open ? (
    <div
      className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-3 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
      data-swipe-ignore="true"
      onClick={() => setOpen(false)}
    >
      <div
        style={{
          backgroundColor: 'var(--bx-bg)',
          borderColor: 'var(--bx-gold)',
          color: 'var(--bx-ink)',
        }}
        className="w-full max-w-md border-2 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[75dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div
          style={{
            background: 'linear-gradient(135deg, var(--bx-header) 0%, var(--bx-header-2) 100%)',
            color: '#FFFFFF',
            borderColor: 'var(--bx-gold)',
          }}
          className="flex items-center justify-between px-4 py-3 border-b shrink-0"
        >
          <span className="font-granth font-bold text-sm truncate" style={{ color: '#FFFFFF' }}>
            {title || placeholder}
          </span>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1 rounded-full hover:bg-white/15 text-white cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Smooth Scrollable Options List */}
        <div className="overflow-y-auto overscroll-contain p-2.5 space-y-1.5">
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                style={
                  isSelected
                    ? {
                        background: 'linear-gradient(135deg, var(--bx-header) 0%, var(--bx-header-2) 100%)',
                        color: '#FFFFFF',
                        borderColor: 'var(--bx-gold)',
                      }
                    : {
                        backgroundColor: 'var(--bx-panel)',
                        color: 'var(--bx-ink)',
                        borderColor: 'var(--bx-line)',
                      }
                }
                className="w-full px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2.5 cursor-pointer transition hover:brightness-98"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-xs sm:text-sm font-bold leading-snug break-words">
                    {opt.label}
                  </div>
                  {opt.sublabel && (
                    <div
                      className="text-[10.5px] mt-0.5 truncate"
                      style={{ color: isSelected ? 'var(--bx-head-sub)' : 'var(--bx-mute)' }}
                    >
                      {opt.sublabel}
                    </div>
                  )}
                </div>
                {isSelected && <Check className="w-4 h-4 shrink-0" style={{ color: 'var(--bx-head-sub)' }} />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        style={{
          backgroundColor: 'var(--bx-panel)',
          borderColor: 'var(--bx-line)',
          color: 'var(--bx-ink)',
        }}
        className={`w-full flex items-center justify-between gap-1.5 rounded-xl border text-left font-bold cursor-pointer active:scale-[0.99] transition ${
          compact ? 'px-2.5 py-1.5 text-xs min-h-[34px]' : 'px-3 py-2 text-xs min-h-[42px]'
        } ${className}`}
      >
        <span className="truncate flex-1">{selected ? selected.label : placeholder}</span>
        <ChevronDown className="w-3.5 h-3.5 opacity-75 shrink-0" style={{ color: 'var(--bx-mark)' }} />
      </button>

      {modal && typeof document !== 'undefined' ? createPortal(modal, document.body) : modal}
    </>
  );
};

export default ParchmentSelect;
