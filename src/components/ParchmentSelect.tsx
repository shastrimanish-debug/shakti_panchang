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
        className="w-full max-w-md bg-[#FAF2E4] border-2 border-[#B56A00] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[75dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-[#5C3A21] text-[#FAF2E4] border-b border-[#B56A00] shrink-0">
          <span className="font-granth font-bold text-sm text-[#FFD88A] truncate">
            {title || placeholder}
          </span>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1 rounded-full hover:bg-white/15 text-[#FAF2E4] cursor-pointer"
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
                className={`w-full px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2.5 cursor-pointer transition ${
                  isSelected
                    ? 'bg-[#6E1409] text-white border-[#6E1409] shadow-xs'
                    : 'bg-[#FFFDF8] text-[#3E2714] border-[#8C6239]/25 hover:bg-[#F4E8D1]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="text-xs sm:text-sm font-bold leading-snug break-words">
                    {opt.label}
                  </div>
                  {opt.sublabel && (
                    <div
                      className={`text-[10.5px] mt-0.5 truncate ${
                        isSelected ? 'text-amber-200' : 'text-[#735133]'
                      }`}
                    >
                      {opt.sublabel}
                    </div>
                  )}
                </div>
                {isSelected && <Check className="w-4 h-4 text-[#FFD88A] shrink-0" />}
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
        className={`w-full flex items-center justify-between gap-1.5 rounded-xl bg-[#FAF2E4] border border-[#8C6239]/40 text-left font-bold text-[#4A0E0E] cursor-pointer hover:border-[#B56A00] active:scale-[0.99] transition ${
          compact ? 'px-2.5 py-1.5 text-xs min-h-[34px]' : 'px-3 py-2 text-xs min-h-[42px]'
        } ${className}`}
      >
        <span className="truncate flex-1">{selected ? selected.label : placeholder}</span>
        <ChevronDown className="w-3.5 h-3.5 opacity-75 shrink-0" />
      </button>

      {modal && typeof document !== 'undefined' ? createPortal(modal, document.body) : modal}
    </>
  );
};

export default ParchmentSelect;
