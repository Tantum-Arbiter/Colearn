/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async redirects() {
    return [{ source: '/delete-account', destination: '/support/delete-account', permanent: true }];
  },
};

module.exports = nextConfig;

