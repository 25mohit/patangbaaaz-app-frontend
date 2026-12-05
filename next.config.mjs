const nextConfig = {
  devIndicators: false,
  async headers() {
    const headers = [
      {
        key: "Content-Security-Policy",
        value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
      },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "X-Content-Type-Options", value: "nosniff" },
    ];
    if (process.env.NODE_ENV === "production")
      headers.push({
        key: "Strict-Transport-Security",
        value: "max-age=31536000",
      });
    return [
      { source: "/:path*", headers },
      ...["/admin/:path*", "/adming/:path*", "/api/auth/operations/:path*"].map(
        (source) => ({
          source,
          headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
        }),
      ),
    ];
  },
};
export default nextConfig;
