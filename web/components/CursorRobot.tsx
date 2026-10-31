"use client";

import {
  motion,
  useAnimationControls,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "motion/react";
import type { TargetAndTransition } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";

const GLOW_COLORS = ["#66b5ff", "#a78bfa", "#f472b6", "#fb7185", "#fbbf24", "#34d399"];
const EYE_TRAVEL = 3.5;
const EYE_PATHS = {
  left: {
    calm: "M20 28 C20 25.79 21.79 24 24 24 C26.21 24 28 25.79 28 28 L28 36 C28 38.21 26.21 40 24 40 C21.79 40 20 38.21 20 36 Z",
    angry: "M20 29 C21.2 27.4 23.4 26.3 28 27 C28 27 28 27 28 27 L28 34 C25.8 35.4 23.1 36.3 20 36 C20 33.8 20 31.2 20 29 Z",
    critical: "M20 31 C22 29.4 25 28.6 28 29 C28 29 28 29 28 29 L28 33 C25 34 22 34.4 20 34 C20 33 20 32 20 31 Z",
  },
  right: {
    calm: "M36 28 C36 25.79 37.79 24 40 24 C42.21 24 44 25.79 44 28 L44 36 C44 38.21 42.21 40 40 40 C37.79 40 36 38.21 36 36 Z",
    angry: "M44 29 C42.8 27.4 40.6 26.3 36 27 C36 27 36 27 36 27 L36 34 C38.2 35.4 40.9 36.3 44 36 C44 33.8 44 31.2 44 29 Z",
    critical: "M44 31 C42 29.4 39 28.6 36 29 C36 29 36 29 36 29 L36 33 C39 34 42 34.4 44 34 C44 33 44 32 44 31 Z",
  },
};
const MAX_ANGER = 10;
const REACTIONS: TargetAndTransition[] = [
  {},
  { scale: [1, 1.16, 0.94, 1], rotate: [0, -8, 8, 0], transition: { duration: 0.65, ease: "easeOut" } },
  { x: [0, -7, 7, -5, 5, 0], rotate: [0, -5, 5, 0], transition: { duration: 0.6, ease: "easeOut" } },
  { scale: [1, 0.85, 1.25, 1], y: [0, 5, -8, 0], transition: { duration: 0.65, ease: "easeOut" } },
  { rotate: [0, 360], scale: [1, 0.85, 1.12, 1], transition: { duration: 0.8, ease: "easeInOut" } },
  { rotate: [0, -18, 18, -12, 12, 0], scale: [1, 1.15, 0.9, 1], transition: { duration: 0.7, ease: "easeOut" } },
  { x: [0, -10, 10, -8, 8, 0], y: [0, -5, 5, -3, 3, 0], transition: { duration: 0.7, ease: "easeOut" } },
  { rotate: [0, -360], scale: [1, 1.3, 0.8, 1], transition: { duration: 0.85, ease: "easeInOut" } },
  { x: [0, -12, 12, -10, 10, -6, 6, 0], rotate: [0, 12, -12, 8, -8, 0], transition: { duration: 0.75, ease: "easeOut" } },
  { scale: [1, 1.35, 0.85, 1.2, 0.95, 1], rotate: [0, -15, 15, -8, 8, 0], transition: { duration: 0.9, ease: "easeOut" } },
];
const PARTICLES = Array.from({ length: 24 }, (_, index) => ({
  angle: (index / 24) * Math.PI * 2 + (index % 3) * 0.08,
  distance: 46 + (index % 5) * 10,
  size: 4 + (index % 3) * 2,
  color: GLOW_COLORS[index % GLOW_COLORS.length],
}));

export function CursorRobot() {
  const boundaryRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLButtonElement>(null);
  const explosionTimerRef = useRef<number | null>(null);
  const clickGuardTimerRef = useRef<number | null>(null);
  const suppressClickRef = useRef(false);
  const reducedMotion = useReducedMotion();
  const controls = useAnimationControls();
  const [colorIndex, setColorIndex] = useState(0);
  const [anger, setAnger] = useState(0);
  const [pulse, setPulse] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [exploded, setExploded] = useState(false);
  const targetX = useMotionValue(0);
  const targetY = useMotionValue(0);
  const pupilX = useSpring(targetX, { stiffness: 850, damping: 42, mass: 0.18 });
  const pupilY = useSpring(targetY, { stiffness: 850, damping: 42, mass: 0.18 });
  const glowColor = GLOW_COLORS[colorIndex];
  const angry = anger > 0;

  useEffect(() => {
    if (reducedMotion) {
      targetX.set(0);
      targetY.set(0);
      return;
    }

    const followPointer = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const rect = rootRef.current?.getBoundingClientRect();
      if (!rect) return;

      const deltaX = event.clientX - (rect.left + rect.width / 2);
      const deltaY = event.clientY - (rect.top + rect.height / 2);
      const distance = Math.hypot(deltaX, deltaY);
      if (distance === 0) {
        targetX.set(0);
        targetY.set(0);
        return;
      }

      const strength = Math.min(1, distance / 45);
      targetX.set((deltaX / distance) * EYE_TRAVEL * strength);
      targetY.set((deltaY / distance) * EYE_TRAVEL * strength);
    };
    const resetEyes = () => {
      targetX.set(0);
      targetY.set(0);
    };

    window.addEventListener("pointermove", followPointer, { passive: true });
    window.addEventListener("blur", resetEyes);
    return () => {
      window.removeEventListener("pointermove", followPointer);
      window.removeEventListener("blur", resetEyes);
    };
  }, [reducedMotion, targetX, targetY]);

  useEffect(() => {
    return () => {
      if (explosionTimerRef.current !== null) window.clearTimeout(explosionTimerRef.current);
      if (clickGuardTimerRef.current !== null) window.clearTimeout(clickGuardTimerRef.current);
    };
  }, []);

  const explode = () => {
    setExploded(true);
    if (reducedMotion) {
      controls.set({ opacity: 0 });
    } else {
      void controls.start({
        opacity: [1, 1, 0],
        scale: [1, 1.35, 0.1],
        rotate: [0, 25, 90],
        transition: { duration: 0.75, ease: "easeIn" },
      });
    }

    explosionTimerRef.current = window.setTimeout(() => {
      setExploded(false);
      setAnger(0);
      controls.set({ opacity: 1, x: 0, y: 0, rotate: 0, scale: reducedMotion ? 1 : 0.2 });
      if (!reducedMotion) {
        void controls.start({ scale: [0.2, 1.18, 1], transition: { duration: 0.55, ease: "easeOut" } });
      }
    }, reducedMotion ? 250 : 1400);
  };

  const reactToClick = () => {
    if (suppressClickRef.current || exploded) return;
    const nextAnger = Math.min(anger + 1, MAX_ANGER);
    setColorIndex((current) => {
      const offset = 1 + Math.floor(Math.random() * (GLOW_COLORS.length - 1));
      return (current + offset) % GLOW_COLORS.length;
    });
    setAnger(nextAnger);
    setPulse((current) => current + 1);

    if (nextAnger === MAX_ANGER) {
      explode();
    } else if (!reducedMotion) {
      void controls.start(REACTIONS[nextAnger]);
    }
  };

  return (
    <div ref={boundaryRef} className="cursor-robot-boundary no-print">
      <motion.button
        ref={rootRef}
        type="button"
        className="cursor-robot"
        style={{ "--robot-glow": glowColor } as CSSProperties}
        data-angry={angry}
        data-dragging={dragging}
        data-level={anger}
        drag={!exploded}
        dragConstraints={boundaryRef}
        dragElastic={0.08}
        dragMomentum={false}
        whileDrag={reducedMotion ? undefined : { scale: 1.08 }}
        onDragStart={() => {
          suppressClickRef.current = true;
          setDragging(true);
        }}
        onDragEnd={() => {
          setDragging(false);
          clickGuardTimerRef.current = window.setTimeout(() => {
            suppressClickRef.current = false;
          }, 0);
        }}
        disabled={exploded}
        aria-label={exploded ? "Робот взорвался" : "Перетащить или оживить робота"}
        title="Перетащи меня или нажми 10 раз"
        onClick={reactToClick}
      >
        <motion.span
          key={pulse}
          className="cursor-robot__aura"
          initial={false}
          animate={
            exploded
              ? { opacity: 0, scale: 1.2 }
              : !reducedMotion && angry
                ? { opacity: [0, 0.35, 0], scale: [0.9, 1.12, 1] }
                : { opacity: 0, scale: 1 }
          }
          transition={{ duration: 0.45, ease: "easeOut" }}
          aria-hidden
        />
        <motion.span className="cursor-robot__body" animate={controls} aria-hidden>
          <svg viewBox="0 0 64 64" role="presentation">
            <circle cx="32" cy="32" r="29" fill="#171717" />
            <circle cx="32" cy="32" r="28.5" fill="none" stroke="rgb(255 255 255 / 0.16)" />
            <motion.g style={{ x: pupilX, y: pupilY }}>
              <motion.path
                className="cursor-robot__eye"
                d={EYE_PATHS.left.calm}
                animate={{
                  d: anger >= 8 ? EYE_PATHS.left.critical : angry ? EYE_PATHS.left.angry : EYE_PATHS.left.calm,
                  fill: angry ? glowColor : "#ffffff",
                }}
                transition={reducedMotion ? { duration: 0 } : { duration: 0.22, ease: "easeOut" }}
              />
              <motion.path
                className="cursor-robot__eye"
                d={EYE_PATHS.right.calm}
                animate={{
                  d: anger >= 8 ? EYE_PATHS.right.critical : angry ? EYE_PATHS.right.angry : EYE_PATHS.right.calm,
                  fill: angry ? glowColor : "#ffffff",
                }}
                transition={reducedMotion ? { duration: 0 } : { duration: 0.22, ease: "easeOut" }}
              />
            </motion.g>
          </svg>
        </motion.span>
        {exploded && !reducedMotion && (
          <span className="cursor-robot__particles" aria-hidden>
            {PARTICLES.map((particle, index) => (
              <motion.span
                key={index}
                className="cursor-robot__particle"
                style={{
                  width: particle.size,
                  height: particle.size,
                  background: particle.color,
                }}
                initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
                animate={{
                  x: Math.cos(particle.angle) * particle.distance,
                  y: Math.sin(particle.angle) * particle.distance,
                  scale: [1, 0.8, 0],
                  opacity: [1, 1, 0],
                }}
                transition={{ duration: 0.85 + (index % 4) * 0.06, ease: "easeOut" }}
              />
            ))}
          </span>
        )}
      </motion.button>
      <span className="sr-only" aria-live="polite">
        {exploded ? "Робот взорвался и собирается заново" : anger > 0 ? `Уровень злости робота: ${anger} из 10` : ""}
      </span>
    </div>
  );
}
