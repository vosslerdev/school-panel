import { DevicesManager } from "@/components/DevicesManager";
import { requireRole } from "@/lib/require-session";

export default async function Page() {
  await requireRole(["ADMIN", "DEAN_ADMIN"]);
  return <DevicesManager />;
}
