/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  compress: true,
  poweredByHeader: false,
  transpilePackages: ['@collegenepal/shared'],
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: '**.edusanjal.com' },
      { protocol: 'https', hostname: 'edusanjal.com' },
      { protocol: 'https', hostname: '**.collegesnepal.com' },
      { protocol: 'https', hostname: 'collegesnepal.com' },
      { protocol: 'http', hostname: 'localhost' },
    ],
  },
  async rewrites() {
    const apiTarget = process.env.BACKEND_INTERNAL_URL || 'http://localhost:4000';
    return [
      {
        source: '/api/v1/:path*',
        destination: `${apiTarget}/api/v1/:path*`,
      },
      {
        source: '/api/docs',
        destination: `${apiTarget}/api/docs`,
      },
    ];
  },
};

// Development hot reload and production chunk names must never share output.
export default (phase) => ({
  ...nextConfig,
  distDir: phase === 'phase-development-server' ? '.next' :
    process.env.EDUPOOL_QA_BUILD === '1' ? '.next-qa' : '.next-build',
});
