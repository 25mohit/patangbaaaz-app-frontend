const nextConfig = {
  devIndicators: false,
  async headers() {
    return ["/admin/:path*", "/api/auth/operations/:path*"].map((source) => ({
      source,
      headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
    }));
  },
};
export default nextConfig;
