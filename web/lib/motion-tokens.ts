// Токены моушена реестровых ovio-компонентов (Timeline, TextReveal).
// Держатся отдельно от lib/motion: у реестра своя структура токенов
// (duration/stagger/blur/spring/ease), значения выровнены по таймингам
// проекта (быстрые 0.05–0.2 с, мягкие пружины без перелёта).

import type { Transition } from "motion/react";

type Bezier = [number, number, number, number];

export const motionTokens = {
  duration: {
    instant: 0.05,
    fast: 0.12,
    standard: 0.2,
    exit: 0.18,
    /** Верхняя граница суммарного разгона, сколько бы слов ни было. */
    considered: 0.9,
  },
  stagger: { word: 0.05 },
  blur: {
    subtle: 1,
    soft: 3,
    text: 5,
  },
  ease: {
    enter: [0.16, 1, 0.3, 1] as Bezier,
    standard: [0.4, 0, 0.2, 1] as Bezier,
    exit: [0.4, 0, 1, 1] as Bezier,
  },
  spring: {
    smooth: { type: "spring", stiffness: 210, damping: 26 } as Transition,
    snappy: { type: "spring", stiffness: 420, damping: 32 } as Transition,
    morph: { type: "spring", stiffness: 170, damping: 22 } as Transition,
  },
};
