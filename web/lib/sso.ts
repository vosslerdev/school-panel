import "server-only";

import { createHash, createPublicKey, randomBytes, randomUUID, verify as verifySignature } from "node:crypto";

import { gqlAdmin, GqlResult } from "@/lib/graphql";
import { AuthUser } from "@/lib/session";

// Вход через Zitadel (P0 п.14): authorization code flow с PKCE (S256),
// проверка id_token по JWKS Zitadel, затем сессия в собственном слое BFF —
// Constellation так и остаётся проверять HS256 JWT, выпущенный BFF.

const PKCE_COOKIE = "nm_sso_ctx";
const PKCE_COOKIE_TTL_SEC = 600;

export interface SsoConfig {
  issuer: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

/** SSO включён, если заданы ZITADEL_* переменные (см. web/.env.example). */
export function ssoConfigured(): boolean {
  return Boolean(process.env.ZITADEL_BASE_URL && process.env.ZITADEL_CLIENT_ID && process.env.ZITADEL_CLIENT_SECRET);
}

function config(): SsoConfig | null {
  if (!ssoConfigured()) return null;
  return {
    issuer: (process.env.ZITADEL_ISSUER ?? process.env.ZITADEL_BASE_URL!).replace(/\/+$/, ""),
    clientId: process.env.ZITADEL_CLIENT_ID!,
    clientSecret: process.env.ZITADEL_CLIENT_SECRET!,
    redirectUri: process.env.ZITADEL_REDIRECT_URI ?? "http://localhost:3000/api/auth/sso/callback",
  };
}

export interface SsoContext {
  state: string;
  nonce: string;
  verifier: string;
}

function b64url(input: Buffer): string {
  return input.toString("base64url");
}

/** Формирует bootstrap-контекст: state против CSRF, nonce в id_token, PKCE. */
export function createSsoContext(): SsoContext {
  return {
    state: randomBytes(24).toString("base64url"),
    nonce: randomUUID(),
    verifier: b64url(randomBytes(48)),
  };
}

interface Discovery {
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  jwks_uri: string;
}

async function discovery(issuer: string): Promise<Discovery | null> {
  try {
    const res = await fetch(`${issuer}/.well-known/openid-configuration`);
    if (!res.ok) return null;
    const json = (await res.json()) as Discovery;
    return json;
  } catch {
    return null;
  }
}

/** Данные для старта флоу: адрес authorize + контекст для cookie. */
export async function createSsoStart(): Promise<{ url: string; ctx: SsoContext } | null> {
  const cfg = config();
  if (!cfg) return null;
  const disc = await discovery(cfg.issuer);
  if (!disc) return null;
  const ctx = createSsoContext();
  const challenge = createHash("sha256").update(ctx.verifier).digest();
  const url = new URL(disc.authorization_endpoint);
  url.searchParams.set("client_id", cfg.clientId);
  url.searchParams.set("redirect_uri", cfg.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid profile email");
  url.searchParams.set("state", ctx.state);
  url.searchParams.set("nonce", ctx.nonce);
  url.searchParams.set("code_challenge", b64url(challenge));
  url.searchParams.set("code_challenge_method", "S256");
  return { url: url.toString(), ctx };
}

export { PKCE_COOKIE, PKCE_COOKIE_TTL_SEC };

/** Парсит cookie с контекстом флоу и проверяет state. */
export function parseSsoCookie(value: string | undefined, state: string): SsoContext | null {
  if (!value) return null;
  try {
    const ctx = JSON.parse(value) as SsoContext;
    if (!ctx.state || ctx.state !== state || !ctx.nonce || !ctx.verifier) return null;
    return ctx;
  } catch {
    return null;
  }
}

// ---------- обмен кода и проверка id_token ----------

interface TokenResponse {
  id_token?: string;
  error?: string;
  error_description?: string;
}

interface IdTokenClaims {
  iss: string;
  aud: string | string[];
  exp: number;
  nonce: string;
  email: string;
}

/** Обмен кода на id_token (client_secret_post). */
export async function exchangeCode(
  code: string,
  verifier: string,
): Promise<{ ok: true; claims: IdTokenClaims } | { ok: false; message: string }> {
  const cfg = config();
  if (!cfg) return { ok: false, message: "SSO не настроен" };
  const disc = await discovery(cfg.issuer);
  if (!disc) return { ok: false, message: "Zitadel недоступен по адресу " + cfg.issuer };

  const res = await fetch(disc.token_endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: cfg.redirectUri,
      code_verifier: verifier,
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
    }),
  });
  const json = (await res.json()) as TokenResponse;
  if (!res.ok || !json.id_token) {
    return {
      ok: false,
      message: json.error_description ?? json.error ?? `Zitadel вернул ${res.status}`,
    };
  }

  const claims = await verifyIdToken(json.id_token, disc, cfg);
  return claims
    ? { ok: true, claims }
    : { ok: false, message: "id_token не прошёл проверку подписи/issuer/aud/exp/nonce" };
}

function jwkToKeyObject(jwk: Record<string, string>) {
  try {
    return createPublicKey({ key: jwk as never, format: "jwk" });
  } catch {
    return null;
  }
}

/** RS256-подпись id_token по JWKS + базовые claims (iss, aud, exp, nonce). */
async function verifyIdToken(
  idToken: string,
  disc: Discovery,
  cfg: SsoConfig,
): Promise<IdTokenClaims | null> {
  const [headerB64, payloadB64, signatureB64] = idToken.split(".");
  if (!headerB64 || !payloadB64 || !signatureB64) return null;

  const header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf8")) as { alg: string; kid: string };
  if (header.alg !== "RS256") return null;

  const jwks = await (await fetch(disc.jwks_uri)).json() as { keys?: Record<string, string>[] };
  const jwk = jwks.keys?.find((k) => k.kid === header.kid && k.kty === "RSA");
  const key = jwk ? jwkToKeyObject(jwk) : null;
  if (!key) return null;

  const signature = Buffer.from(signatureB64, "base64url");
  const valid = verifySignature("RSA-SHA256", Buffer.from(`${headerB64}.${payloadB64}`), key, signature);
  if (!valid) return null;

  let claims: IdTokenClaims;
  try {
    claims = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (claims.iss !== disc.issuer) return null;
  const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!aud.includes(cfg.clientId)) return null;
  if (!claims.exp || claims.exp * 1000 <= Date.now()) return null;
  if (!claims.nonce) return null;
  return claims;
}

// ---------- сопоставление пользователя ----------

/** Учётная запись по email из id_token: вход — только в существующую запись
 *  (JIT-созданиеusers за рамками решения, см. AGENTS.md п.14). */
export async function findAppUserByEmail(email: string): Promise<AuthUser | null> {
  const res: GqlResult<{ app_user: { id: number; email: string; role: string; teacher: { name: string } | null; student: { name: string } | null }[] }> =
    await gqlAdmin(
      `query SsoUser($email: String!) {
  app_user(where: { email: { _eq: $email } }, limit: 1) { id email role teacher { name } student { name } }
}`,
      { email: email.trim().toLowerCase() },
    );
  if (res.errors || !res.data) return null;
  const row = res.data.app_user[0];
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    role: row.role as AuthUser["role"],
    name: row.teacher?.name ?? row.student?.name ?? null,
  };
}