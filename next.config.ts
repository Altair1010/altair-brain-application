import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // unzipper/archiver dùng require động (optional @aws-sdk/client-s3) → để Node xử lý
  // lúc runtime thay vì bundle, tránh "Module not found: @aws-sdk/client-s3".
  serverExternalPackages: ['unzipper', 'archiver'],
};

export default nextConfig;
