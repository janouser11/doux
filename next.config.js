const withPWA = require('next-pwa')({
  dest: 'public',
  register: true,
  skipWaiting: true,
  // Only disable PWA in development if ENABLE_PWA is not explicitly set
  disable: process.env.NODE_ENV === 'development' && process.env.ENABLE_PWA !== 'true',
  // Force enable in staging/production when ENABLE_PWA is true
  forceRegister: process.env.ENABLE_PWA === 'true',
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