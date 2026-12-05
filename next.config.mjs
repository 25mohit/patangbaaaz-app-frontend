const nextConfig = {
  devIndicators: false,
  async redirects() {
    return [
      { source: "/adming", destination: "/admin/database", permanent: false },
      {
        source: "/adming/:path+",
        destination: "/admin/:path+",
        permanent: false,
      },
    ];
  },
};
export default nextConfig;
