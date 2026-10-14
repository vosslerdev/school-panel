import "server-only";

import { GetObjectCommand, PutObjectCommand, DeleteObjectCommand, CreateBucketCommand, HeadBucketCommand, S3Client } from "@aws-sdk/client-s3";

// Объектное хранилище проекта — RustFS (S3-совместимое, сервис rustfs в
// docker-compose). Локально это http://localhost:9000, консоль — 9001.
// Переменные в web/.env.local; если S3_ENDPOINT не задан, файлы хранятся
// на диске (AVATAR_DIR) — этим пользуются тесты и запуск без стека.

export interface S3Config {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  forcePathStyle: boolean;
}

function env(): S3Config | null {
  const endpoint = process.env.S3_ENDPOINT?.trim();
  const accessKeyId = process.env.S3_ACCESS_KEY?.trim();
  const secretAccessKey = process.env.S3_SECRET_KEY?.trim();
  const bucket = process.env.S3_BUCKET?.trim();
  if (!endpoint || !accessKeyId || !secretAccessKey || !bucket) return null;
  return {
    endpoint,
    bucket,
    accessKeyId,
    secretAccessKey,
    region: process.env.S3_REGION?.trim() || "us-east-1",
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== "false",
  };
}

export function s3Enabled(): boolean {
  return env() !== null;
}

let client: S3Client | null = null;
let bucketReady: Promise<void> | null = null;

function getClient(cfg: S3Config): S3Client {
  if (!client) {
    client = new S3Client({
      endpoint: cfg.endpoint,
      region: cfg.region,
      forcePathStyle: cfg.forcePathStyle,
      credentials: { accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey },
    });
  }
  return client;
}

/** Бакет создаётся один раз лениво: отдельный шаг инициализации не нужен. */
async function ensureBucket(cfg: S3Config): Promise<void> {
  if (!bucketReady) {
    const c = getClient(cfg);
    bucketReady = (async () => {
      try {
        await c.send(new HeadBucketCommand({ Bucket: cfg.bucket }));
      } catch {
        await c.send(new CreateBucketCommand({ Bucket: cfg.bucket }));
      }
    })().catch((e) => {
      bucketReady = null;
      throw e;
    });
  }
  return bucketReady;
}

export async function s3Put(key: string, body: Uint8Array, contentType: string): Promise<void> {
  const cfg = env();
  if (!cfg) throw new Error("S3 не настроен (S3_ENDPOINT/S3_ACCESS_KEY/S3_SECRET_KEY/S3_BUCKET)");
  await ensureBucket(cfg);
  await getClient(cfg).send(
    new PutObjectCommand({ Bucket: cfg.bucket, Key: key, Body: body, ContentType: contentType }),
  );
}

export async function s3Get(key: string): Promise<{ bytes: Buffer; mime: string } | null> {
  const cfg = env();
  if (!cfg) return null;
  const res = await getClient(cfg).send(new GetObjectCommand({ Bucket: cfg.bucket, Key: key }));
  const type = res.Body as { transformToByteArray?: () => Promise<Uint8Array> } | undefined;
  const bytes = type?.transformToByteArray ? Buffer.from(await type.transformToByteArray()) : null;
  if (!bytes) return null;
  return { bytes, mime: res.ContentType ?? "application/octet-stream" };
}

export async function s3Delete(key: string): Promise<void> {
  const cfg = env();
  if (!cfg) return;
  await getClient(cfg).send(new DeleteObjectCommand({ Bucket: cfg.bucket, Key: key }));
}
