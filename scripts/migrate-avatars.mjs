// Перенос аватаров из data URL в объектное хранилище (разовый скрипт).
//
// Аватары больше не хранятся в колонках как data URL: сервер кладёт объект в
// S3-совместимое хранилище (RustFS) и пишет в колонку ссылку
// /api/avatar/<id>?v=N. Старые значения нужно перенести, иначе картинки
// останутся инлайном в HTML списков.
//
// Запуск из корня репозитория:
//   node scripts/migrate-avatars.mjs            # перенести
//   node scripts/migrate-avatars.mjs --dry-run  # только показать
//
// Ключи S3 берутся из web/.env.local (S3_ENDPOINT, S3_ACCESS_KEY,
// S3_SECRET_KEY, S3_BUCKET). Скрипт идемпотентен: ссылки и пустые значения
// пропускаются.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { createRequire } from "node:module";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
// AWS SDK ставится в web/, скрипт лежит в корне — резолвим через web/package.json
const { S3Client, PutObjectCommand } = createRequire(join(ROOT, "web", "package.json"))(
  "@aws-sdk/client-s3",
);
const DRY_RUN = process.argv.includes("--dry-run");
const MAX_BYTES = 200_000;
const DATA_URL = /^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/;
const REF = /^\/api\/avatar\/\d+(\?v=\d+)?$/;

function env() {
  const out = {};
  for (const line of readFileSync(join(ROOT, "web", ".env.local"), "utf8").split("\n")) {
    const line2 = line.trim();
    if (!line2 || line2.startsWith("#") || !line2.includes("=")) continue;
    out[line2.slice(0, line2.indexOf("=")).trim()] = line2.slice(line2.indexOf("=") + 1).trim();
  }
  return out;
}

const ENV = env();
for (const key of ["S3_ENDPOINT", "S3_ACCESS_KEY", "S3_SECRET_KEY", "S3_BUCKET"]) {
  if (!ENV[key]) {
    console.error(`в web/.env.local нет ${key}`);
    process.exit(1);
  }
}

const s3 = new S3Client({
  endpoint: ENV.S3_ENDPOINT,
  region: ENV.S3_REGION || "us-east-1",
  forcePathStyle: ENV.S3_FORCE_PATH_STYLE !== "false",
  credentials: { accessKeyId: ENV.S3_ACCESS_KEY, secretAccessKey: ENV.S3_SECRET_KEY },
});

const GRAPHQL_ENDPOINT = ENV.GRAPHQL_ENDPOINT;
const ADMIN_SECRET = ENV.GRAPHQL_ADMIN_SECRET;

async function gql(query, variables = {}) {
  const res = await fetch(GRAPHQL_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-hasura-admin-secret": ADMIN_SECRET },
    body: JSON.stringify({ query, variables }),
  });
  return res.json();
}

async function migrate(table) {
  // selection set обязателен: без него Constellation отвечает ошибкой
  const data = await gql(`query { items: ${table} { id avatar } }`);
  if (data.errors) {
    console.error(`${table}: запрос не удался — ${data.errors.map((e) => e.message).join("; ")}`);
    process.exitCode = 1;
    return 0;
  }
  const rows = (data.data?.items ?? []).filter((r) => r.avatar);
  let moved = 0;
  let skipped = 0;
  for (const row of rows) {
    if (REF.test(row.avatar)) {
      skipped++;
      continue;
    }
    const m = DATA_URL.exec(row.avatar);
    if (!m) {
      console.log(`  ${table}#${row.id}: не изображение, пропущено`);
      skipped++;
      continue;
    }
    const bytes = Buffer.from(m[2], "base64");
    if (bytes.length === 0 || bytes.length > MAX_BYTES) {
      console.log(`  ${table}#${row.id}: ${bytes.length} байт — лимит ${MAX_BYTES}, пропущено`);
      skipped++;
      continue;
    }
    const mime = m[1] === "image/jpg" ? "image/jpeg" : m[1];
    const key = `avatars/${row.id}-1.img`;
    if (DRY_RUN) {
      console.log(`  ${table}#${row.id}: ${bytes.length} байт -> ${ENV.S3_BUCKET}/${key}`);
    } else {
      await s3.send(new PutObjectCommand({ Bucket: ENV.S3_BUCKET, Key: key, Body: bytes, ContentType: mime }));
      const upd = await gql(
        // Constellation: селектор первичного ключа — pk_columns, не id
        `mutation S($id: Int!, $avatar: String!) { update_${table}_by_pk(pk_columns: { id: $id }, _set: { avatar: $avatar }) { id } }`,
        { id: row.id, avatar: `/api/avatar/${row.id}?v=1` },
      );
      if (upd.errors) {
        console.log(`  ${table}#${row.id}: объект загружен, ссылку не обновили — ${upd.errors[0].message}`);
        continue;
      }
    }
    moved++;
  }
  console.log(`${table}: перенесено ${moved}, пропущено ${skipped}`);
  return moved;
}

console.log(`хранилище: ${ENV.S3_ENDPOINT}, бакет ${ENV.S3_BUCKET}${DRY_RUN ? " (dry-run)" : ""}`);
const total = (await migrate("app_user")) + (await migrate("teacher"));
console.log(`итого перенесено: ${total}`);
