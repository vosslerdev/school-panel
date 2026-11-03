"use client";

import { useEffect, useState } from "react";

import { TextReveal } from "@/components/ovio/text-reveal/text-reveal";

/** Диапазоны часов и приветствия по ним. Варианты чередуются по дню,
 * чтобы фраза не приедалась, но в течение дня остаётся стабильной. */
const PHRASES: { from: number; to: number; variants: string[] }[] = [
  { from: 5, to: 12, variants: ["Доброе утро", "С добрым утром", "Продуктивного утра"] },
  { from: 12, to: 17, variants: ["Добрый день", "Хорошего дня", "Приятной работы"] },
  { from: 17, to: 23, variants: ["Добрый вечер", "Хороший вечер", "Приятного вечера"] },
  { from: 23, to: 24, variants: ["Доброй ночи", "Спокойной ночи"] },
  { from: 0, to: 5, variants: ["Доброй ночи", "Спокойной ночи", "До утра ещё далеко"] },
];

function pickPhrase(now: Date): string {
  const hour = now.getHours();
  const bucket = PHRASES.find((b) => hour >= b.from && hour < b.to) ?? PHRASES[2]!;
  const dayIndex = Math.floor(now.getTime() / 86_400_000);
  return bucket.variants[dayIndex % bucket.variants.length]!;
}

/**
 * Приветствие в левом верхнем углу дашборда: выбирается по местному времени
 * пользователя и раскрывается по словам (TextReveal). Рендерится только после
 * монтирования — время на сервере и клиенте может различаться, поэтому до
 * гидратации строка остаётся пустой (как у CurrentDateTime).
 */
export function DashboardGreeting() {
  const [greeting, setGreeting] = useState<string | null>(null);

  useEffect(() => {
    setGreeting(pickPhrase(new Date()));
  }, []);

  if (!greeting) return null;

  return (
    <TextReveal as="p" text={greeting} className="dash-header__greet" delay={0.1} />
  );
}
