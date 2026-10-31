export type BundleVersion = {
  version: string;
  raw: number;
  gzip: number;
  brotli?: number;
  dependencies?: number;
};
