"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const CursorRobot = dynamic(
  () => import("@/components/CursorRobot").then((module) => module.CursorRobot),
  { ssr: false },
);

export function LazyCursorRobot() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const navigatorWithHints = navigator as Navigator & {
      connection?: { saveData?: boolean };
      deviceMemory?: number;
    };
    const constrainedDevice =
      window.matchMedia("(prefers-reduced-motion: reduce), (pointer: coarse)").matches ||
      navigatorWithHints.connection?.saveData === true ||
      (navigatorWithHints.deviceMemory !== undefined && navigatorWithHints.deviceMemory <= 4) ||
      (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 2);

    if (constrainedDevice) return;

    let idleId: number | null = null;
    let timerId: number | null = null;
    const mount = () => setEnabled(true);

    if (typeof window.requestIdleCallback === "function") {
      idleId = window.requestIdleCallback(mount, { timeout: 2000 });
    } else {
      timerId = window.setTimeout(mount, 1000);
    }

    return () => {
      if (idleId !== null) window.cancelIdleCallback(idleId);
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, []);

  return enabled ? <CursorRobot /> : null;
}
