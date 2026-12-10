/** @type {import('next').NextConfig} */
const backendOrigin = (
  process.env.BACKEND_ORIGIN || "http://127.0.0.1:4000"
).replace(/\/+$/, "");

const nextConfig = {
  reactStrictMode: true,

  /**
   * Keep browser traffic same-origin. In development Next proxies the API to
   * the local Express server, which means no CORS preflights and a clean
   * console even when the backend is not running. In production Nginx handles
   * /api before requests ever reach Next, so these rewrites are unused.
   */
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: `${backendOrigin}/api/v1/:path*`,
      },
    ];
  },
};

module.exports = nextConfig;
