import { DatabaseStoragePanel } from "@/components/DatabaseStoragePanel";
import { GraphqlHealthPanel } from "@/components/GraphqlHealthPanel";
import { isDemoMode } from "@/lib/demo";
import { gql } from "@/lib/graphql";
import { requireSession } from "@/lib/require-session";
import { getDbStats } from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function Health() {
  const session = await requireSession();
  const [res, stats] = await Promise.all([
    gql<{ __typename: string }>("query __ping { __typename }"),
    session?.role === "ADMIN" ? getDbStats() : Promise.resolve(null),
  ]);
  const ok = Boolean(res.data);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">Проверка связи с GraphQL</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Запрос <code className="rounded bg-muted px-1 py-0.5">__typename</code> к Constellation.
        </p>
      </div>

      <GraphqlHealthPanel
        ok={ok}
        endpoint={isDemoMode() ? "Встроенные демо-данные" : process.env.GRAPHQL_ENDPOINT ?? "(default)"}
        errors={res.errors?.map((error) => error.message)}
      />

      {stats ? <DatabaseStoragePanel stats={stats} /> : null}
    </div>
  );
}
