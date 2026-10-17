"use client";

import { useEffect } from "react";

import { useSoundCue, type SoundName } from "@/components/ui/sound";

/**
 * Звук для уведомлений (components/ui/toast.tsx): успех — «успешно», ошибка —
 * «ошибка», предупреждение — «предупреждение», состояние «pending» — щелчок
 * ожидания. Нажатия на кнопки и так озвучены (@kobra/sound), а вот результат
 * операции раньше был молчалив — его и закрывает этот компонент.
 *
 * Слушает события шины toast, а не подменяет её функции: обновление уведомления
 * с тем же id («pending» → «success») не переигрывает звук дважды.
 */
const CUE: Record<string, SoundName> = {
  success: "success",
  error: "error",
  warning: "warning",
  pending: "chirp",
};

const EVENT = "nm:toast";

interface Note {
  id: string;
  state?: string;
}

export function SoundToasts() {
  const cue = useSoundCue();

  useEffect(() => {
    const onToast = (event: Event) => {
      const note = (event as CustomEvent<Note>).detail;
      const sound = CUE[note.state ?? ""];
      if (sound) cue(sound);
    };
    window.addEventListener(EVENT, onToast);
    return () => window.removeEventListener(EVENT, onToast);
  }, [cue]);

  return null;
}