import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { gql } from "@/lib/graphql";

export const dynamic = "force-dynamic";

export default async function Health() {
  const res = await gql<{ __typename: string }>("query __ping { __typename }");
  const ok = Boolean(res.data);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">Проверка связи с GraphQL</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Запрос <code className="rounded bg-muted px-1 py-0.5">__typename</code> к Constellation.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Состояние endpoint</CardTitle>
          <CardDescription>
            Endpoint: <code>{process.env.GRAPHQL_ENDPOINT ?? "(default)"}</code>
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          <Badge variant={ok ? "default" : "destructive"} className="w-fit">
            {ok ? "OK: endpoint отвечает" : "Ошибка соединения"}
          </Badge>
          {res.errors && (
            <pre className="overflow-x-auto rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm whitespace-pre-wrap text-destructive">
              {res.errors.map((e) => e.message).join("\n")}
            </pre>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
