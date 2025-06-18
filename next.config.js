const withPWA = require('next-pwa')({
  dest: 'public',
  register: true,
  skipWaiting: false,  // Don't auto-skip waiting to prevent redundant state
  // Only disable PWA in development if ENABLE_PWA is not explicitly set
  disable: process.env.NODE_ENV === 'development' && process.env.ENABLE_PWA !== 'true',
  // Clean registration configuration
  sw: 'sw.js',
  scope: '/',
  runtimeCaching: [
    {
      urlPattern: /^https?.*$/,
      handler: 'NetworkFirst',
      options: {
        cacheName: 'offlineCache',
        expiration: {
          maxEntries: 200,
        },
      },
    },
  ],
  buildExcludes: [/middleware-manifest.json$/],
})

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    // Configure domains for external images (Google profile pictures)
    domains: [
      'lh3.googleusercontent.com',
      'lh4.googleusercontent.com', 
      'lh5.googleusercontent.com',
      'lh6.googleusercontent.com'
    ],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.googleusercontent.com',
        pathname: '/**',
      },
    ],
  },
}

module.exports = withPWA(nextConfig)