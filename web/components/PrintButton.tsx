"use client";

import { Printer } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useSoundCue } from "@/components/ui/sound";

/**
 * Кнопка печати: сигнал (@kobra/sound) и вызов системного диалога печати.
 * Что попадёт на бумагу, задаёт @media print в app/globals.css: скрываются
 * меню и шапка, остаётся содержимое области `print-area`.
 */
export function PrintButton({
  label = "Печать",
  className,
}: {
  label?: string;
  className?: string;
}) {
  const cue = useSoundCue();

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={className}
      data-sound="command"
      onClick={() => {
        cue("command");
        // Диалог печати блокирует поток, сигнал успевает прозвучать до него.
        window.setTimeout(() => window.print(), 60);
      }}
    >
      <Printer className="size-3.5" />
      {label}
    </Button>
  );
}