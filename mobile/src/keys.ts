import * as SecureStore from "expo-secure-store";

// Приватный ключ и идентификатор устройства хранятся в защищённом хранилище
// ОС (Keystore / Keychain) — требование P0 п.11 по безопасному хранению.
const UID_KEY = "nm_device_uid";
const PRIV_KEY = "nm_device_private_key";

export async function loadIdentity(): Promise<{ uid: string; privateKey: string } | null> {
  const uid = await SecureStore.getItemAsync(UID_KEY);
  const privateKey = await SecureStore.getItemAsync(PRIV_KEY);
  if (!uid || !privateKey) return null;
  return { uid, privateKey };
}

export async function saveIdentity(uid: string, privateKey: string): Promise<void> {
  await SecureStore.setItemAsync(UID_KEY, uid);
  await SecureStore.setItemAsync(PRIV_KEY, privateKey);
}

export async function clearIdentity(): Promise<void> {
  await SecureStore.deleteItemAsync(UID_KEY);
  await SecureStore.deleteItemAsync(PRIV_KEY);
}
