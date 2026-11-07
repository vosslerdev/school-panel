import "server-only";

import type { Session } from "@/lib/session";

export function isDemoMode(): boolean {
  return process.env.VERCEL === "1" || /^(1|true)$/i.test(process.env.DEMO_MODE?.trim() ?? "");
}

export function getDemoSession(): Session {
  return {
    id: 2,
    email: "teacher2@vsu.by",
    role: "TEACHER",
    name: "Дмитрий Ковалёв",
    avatar: "/demo/teacher-2.png",
    claims: {
      sub: "2",
      role: "TEACHER",
      iat: 0,
      exp: 4_102_444_800,
    },
  };
}
