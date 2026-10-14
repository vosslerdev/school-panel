// Версия приложения — из package.json, чтобы не расходилась с местом,
// где её правит релиз. Показывается в подвале страницы входа.
import pkg from "@/package.json";

export const APP_VERSION = `v${pkg.version}`;
