/** @type {import('next').NextConfig} */
const nextConfig = {
  // Изоляция сборок параллельных инстансов: NEXT_DIST_DIR=.next-test pnpm build
  distDir: process.env.NEXT_DIST_DIR || ".next",
};

export default nextConfig;
