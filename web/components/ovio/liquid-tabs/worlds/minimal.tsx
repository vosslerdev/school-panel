import { LiquidBar, type LiquidLook } from "../parts";
import type { LiquidTabsWorldProps } from "../liquid-tabs";

const look: LiquidLook = {
  world: "minimal",
  track: { background: "var(--ovio-track)", borderRadius: 8 },
  blob: "var(--ovio-accent)",
  blobRadius: "6px",
  on: "var(--ovio-on-accent)",
  off: "var(--ovio-muted)",
  tab: "py-1.5 text-[10px] font-medium sm:text-xs tracking-[-0.01em]",
  label: "text-xs",
  statusText: "text-lg font-medium",
  // A clean glide: both edges critically damped, so it stretches and gathers without overshoot.
  liquid: {
    lead: { stiffness: 520, damping: 46 },
    trail: { stiffness: 230, damping: 30 },
    squash: 0.06,
    round: true,
  },
  dots: ["#c9c6bf", "#97938a", "#161614"],
};

export default function MinimalLiquidTabs(props: LiquidTabsWorldProps) {
  return <LiquidBar look={look} {...props} />;
}
