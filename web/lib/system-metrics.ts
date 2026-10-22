import "server-only";

// Счётчики ошибок в процессе BFF: живут до перезапуска сервера. GraphQL-ошибки
// (сеть, ошибки запроса, отказ прав) учитывает обёртка запросов в lib/graphql.ts.

let graphqlErrors = 0;

export function noteGraphqlError(): void {
  graphqlErrors += 1;
}

export function graphqlErrorCount(): number {
  return graphqlErrors;
}
