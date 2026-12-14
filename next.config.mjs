/** @type {import('next').NextConfig} */
const nextConfig = {
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Resolve `notFound()` metadata before response streaming so missing records
  // receive a real 404 instead of a streamed 200 from the App Router.
  htmlLimitedBots: /.*/,
  // Keep dev access available from the local network without baking a DHCP IP
  // into the production configuration.
  allowedDevOrigins: process.env.NODE_ENV === "development"
    ? ["10.96.154.122", "192.168.0.252", "localhost", "127.0.0.1"]
    : [],
  // Keep deployment tracing scoped to this app rather than parent directories.
  outputFileTracingRoot: process.cwd(),
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "img.youtube.com" },
      { protocol: "https", hostname: "*.ytimg.com" },
      { protocol: "https", hostname: "*.ggpht.com" },
      { protocol: "https", hostname: "*.googleusercontent.com" },
    ],
  },
  async redirects() {
    return [
      { source: '/', destination: '/courses', permanent: true },
      { source: '/home', destination: '/about', permanent: true },
    ]
  },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    }]
  },
}

export default nextConfig
