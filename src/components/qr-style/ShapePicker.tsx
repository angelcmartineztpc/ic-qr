"use client";

import ButtonBase from "@mui/material/ButtonBase";
import { useRef, type KeyboardEvent, type ReactNode } from "react";

export interface ShapeOption<T extends string> {
  value: T;
  label: string;
  icon: ReactNode;
}

/** Opciones con dibujo (como el selector de formas de qr-code-styling): un grupo de radios con teclado y lector de pantalla. */
export function ShapePicker<T extends string>({ label, value, options, disabled, onChange }: { label: string; value: T; options: ShapeOption<T>[]; disabled?: boolean; onChange(next: T): void }) {
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (index: number, event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled || options.length === 0) return;
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (index + 1) % options.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (index - 1 + options.length) % options.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = options.length - 1;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    const target = options[nextIndex];
    if (!target) return;
    onChange(target.value);
    buttonRefs.current[nextIndex]?.focus();
  };

  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-[repeat(auto-fill,minmax(5.75rem,1fr))] gap-2">
      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          <ButtonBase
            key={option.value}
            ref={(el) => {
              buttonRefs.current[index] = el;
            }}
            role="radio"
            aria-checked={selected}
            aria-label={option.label}
            tabIndex={selected ? 0 : -1}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => handleKeyDown(index, event)}
            className={`!flex !min-h-[5.5rem] !min-w-0 !flex-col !items-center !justify-start !gap-1.5 !rounded-xl !border !px-1.5 !py-2 !text-center !text-xs !leading-tight transition-colors ${selected ? "!border-primary !bg-primary/10 !font-semibold !text-primary" : "!border-divider hover:!bg-surface-subtle"}`}
          >
            <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center">{option.icon}</span>
            <span className="w-full text-balance break-words">{option.label}</span>
          </ButtonBase>
        );
      })}
    </div>
  );
}
