import "server-only";

import type { Session } from "@/lib/session";

export function isDemoMode(): boolean {
  return /^(1|true)$/i.test(process.env.DEMO_MODE?.trim() ?? "");
}

export function getDemoSession(): Session {
  return {
    id: 1,
    email: "demo@vsu.by",
    role: "ADMIN",
    name: "Анна Соколова",
    avatar: null,
    claims: {
      sub: "1",
      role: "ADMIN",
      iat: 0,
      exp: 4_102_444_800,
    },
  };
}
