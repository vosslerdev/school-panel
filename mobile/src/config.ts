// Адрес BFF (Next.js). Для устройства в той же Wi-Fi сети укажите LAN IP
// хоста, например http://192.168.1.10:3100. Для эмулятора Android —
// http://10.0.2.2:3100.
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3100";
