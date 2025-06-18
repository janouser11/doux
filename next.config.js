const withPWA = require('next-pwa')({
  dest: 'public',
  register: false,  // Let our custom component handle registration
  skipWaiting: true,  // Allow immediate activation
  disable: process.env.NODE_ENV === 'development' && process.env.ENABLE_PWA !== 'true',
  sw: 'sw.js',
  scope: '/',
  buildExcludes: [
    /middleware-manifest.json$/,
    /app-build-manifest.json$/,
  ],
  publicExcludes: [
    '!pwa-*.html',
  ],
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