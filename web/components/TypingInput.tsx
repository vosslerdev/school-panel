"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ComponentProps } from "react";
import { cn } from "cn";

import { Input } from "@/components/ui/input";

export interface TypingInputProps extends Omit<ComponentProps<typeof Input>, "value"> {
  value: string;
  /** вместо символов печатаются точки — для пароля, чтобы не раскрывать его */
  masked?: boolean;
}

// Анимация печати (motion.dev) для полей формы входа: нативный текст поля
// прозрачен, а поверх него «пропечатывается» зеркало — каждый символ входит
// с пружиной и лёгким блюром, как будто ставится штамп. Каретка остаётся
// нативной (фирменный синий). При prefers-reduced-motion поле ведёт себя
// как обычный Input.
export function TypingInput({ value, masked = false, className, ...props }: TypingInputProps) {
  const reduced = useReducedMotion();
  const chars = masked ? Array.from({ length: value.length }, () => "•") : [...value];

  return (
    <div className="typing-field relative w-full">
      <Input
        {...props}
        value={value}
        data-typing-input
        className={cn(className, !reduced && "text-transparent caret-[#1f7ed4]")}
      />
      {!reduced && chars.length > 0 && (
        // Зеркало повторяет метрики Input (px-2.5, text-base md:text-sm) плюс
        // типографику из className (например, font-mono uppercase у ключа).
        // При автозаполнении браузера прячется (globals.css, .typing-field).
        <div
          aria-hidden
          data-typing-mirror
          className={cn(
            "pointer-events-none absolute inset-0 flex items-center overflow-hidden px-2.5 whitespace-nowrap text-base text-foreground md:text-sm",
            className,
          )}
        >
          {chars.map((ch, i) => (
            <motion.span
              key={i}
              className="inline-block whitespace-pre"
              initial={{ opacity: 0, y: 7, scale: 1.45, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
              transition={{ type: "spring", stiffness: 560, damping: 30, mass: 0.7 }}
            >
              {ch}
            </motion.span>
          ))}
        </div>
      )}
    </div>
  );
}
