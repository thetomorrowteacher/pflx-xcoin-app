/** @type {import('next').NextConfig} */
const nextConfig = {
//  output: 'export',
  images: {
    unoptimized: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  // GEMINI_API_KEY is read at run time from the host's secrets (Vercel env / Worker secret).
  // No fallback key here: it would be built into the server bundle.
  // Allow iframe embedding in PFLX Platform
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'ALLOWALL' },
          { key: 'Content-Security-Policy', value: 'frame-ancestors *' },
        ],
      },
    ];
  },
};

export default nextConfig;
