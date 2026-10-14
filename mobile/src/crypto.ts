import * as Crypto from "expo-crypto";

import { ed25519 } from "@noble/curves/ed25519.js";

// Полифилл getRandomValues для @noble (в RN нет WebCrypto global).
if (typeof globalThis.crypto?.getRandomValues !== "function") {
  (globalThis as Record<string, unknown>).crypto = {
    getRandomValues: (arr: Uint8Array) => Crypto.getRandomValues(arr),
  };
}

export function generateKeyPair(): { privateKeyHex: string; publicKeyHex: string } {
  const priv = ed25519.utils.randomSecretKey();
  const pub = ed25519.getPublicKey(priv);
  return { privateKeyHex: bytesToHex(priv), publicKeyHex: bytesToHex(pub) };
}

export function signHex(message: string, privateKeyHex: string): string {
  return bytesToHex(ed25519.sign(new TextEncoder().encode(message), hexToBytes(privateKeyHex)));
}

/** Случайный nonce в hex (защита от повтора подписи, P0 п.12). */
export function randomNonceHex(length = 16): string {
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function hexToBytes(hex: string): Uint8Array {
  return Uint8Array.from(hex.match(/../g)!.map((b) => parseInt(b, 16)));
}
