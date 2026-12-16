/** @type {import('next').NextConfig} */
const nextConfig = {
  // Native packages Next must load as they are and not bundle. onnxruntime-node and sharp are on Next's own list; this one is not.
  serverExternalPackages: ["@napi-rs/canvas"],
};

export default nextConfig;
