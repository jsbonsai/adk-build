import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Optimize production builds
  reactStrictMode: true,
  
  // Optimize images
  images: {
    domains: [
      'lh3.googleusercontent.com', // Google profile images
      'img.clerk.com', // Clerk profile images
      'images.clerk.dev', // Clerk dev images
    ],
    formats: ['image/avif', 'image/webp'],
  },
  
  // Security headers - these will be merged with Vercel's headers
  // TEMPORARILY DISABLED FOR DEBUGGING
  // async headers() {
  //   return [
  //     {
  //       source: '/:path*',
  //       headers: [
  //         {
  //           key: 'X-DNS-Prefetch-Control',
  //           value: 'on'
  //         },
  //         {
  //           key: 'Strict-Transport-Security',
  //           value: 'max-age=63072000; includeSubDomains; preload'
  //         },
  //         {
  //           key: 'X-Content-Type-Options',
  //           value: 'nosniff'
  //         },
  //         {
  //           key: 'X-Frame-Options',
  //           value: 'DENY'
  //         },
  //         {
  //           key: 'X-XSS-Protection',
  //           value: '1; mode=block'
  //         },
  //         {
  //           key: 'Referrer-Policy',
  //           value: 'strict-origin-when-cross-origin'
  //         },
  //         {
  //           key: 'Permissions-Policy',
  //           value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()'
  //         },
  //         {
  //           key: 'Content-Security-Policy',
  //           value: process.env.NODE_ENV === 'production'
  //             ? "default-src 'self'; script-src 'self' 'unsafe-eval' 'unsafe-inline' *.clerk.com *.clerkstatic.com; style-src 'self' 'unsafe-inline' *.clerk.com; img-src 'self' data: blob: *.clerk.com *.clerkstatic.com *.googleusercontent.com; font-src 'self' data: *.clerk.com *.clerkstatic.com; connect-src 'self' *.clerk.com *.clerkstatic.com wss://*.clerk.com https://*.googleapis.com https://api.adk.build; frame-src 'self' *.clerk.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests;"
  //             : "default-src 'self'; script-src 'self' 'unsafe-eval' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: *; font-src 'self' data:; connect-src 'self' ws: wss: http: https:; frame-src 'self' *;"
  //         }
  //       ]
  //     },
  //     {
  //       // Cache static assets
  //       source: '/assets/:path*',
  //       headers: [
  //         {
  //           key: 'Cache-Control',
  //           value: 'public, max-age=31536000, immutable'
  //         }
  //       ]
  //     },
  //     {
  //       // Don't cache API routes
  //       source: '/api/:path*',
  //       headers: [
  //         {
  //           key: 'Cache-Control',
  //           value: 'no-store, no-cache, must-revalidate, max-age=0'
  //         }
  //       ]
  //     }
  //   ]
  // },
  
  // Redirects for common patterns
  async redirects() {
    return [
      {
        source: '/home',
        destination: '/',
        permanent: true,
      },
      {
        source: '/app',
        destination: '/dashboard',
        permanent: true,
      },
    ]
  },
  
  // Bundle analyzer (only in development)
  webpack: (config, { dev, isServer }) => {
    // Only analyze client-side bundles in development
    if (!isServer && dev && process.env.ANALYZE === 'true') {
      const { BundleAnalyzerPlugin } = require('webpack-bundle-analyzer');
      config.plugins.push(
        new BundleAnalyzerPlugin({
          analyzerMode: 'server',
          analyzerPort: isServer ? 8888 : 8889,
          openAnalyzer: true,
        })
      );
    }
    
    return config;
  },
  
  // Experimental features for better performance
  experimental: {
    // Enable partial prerendering for faster initial loads
    // ppr: true, // Only available in canary builds
    // Optimize package imports
    optimizePackageImports: [
      '@clerk/nextjs',
      'lucide-react',
      '@radix-ui/react-dropdown-menu',
      '@radix-ui/react-dialog',
      '@radix-ui/react-slot',
      '@tanstack/react-query',
    ],
  },
  
  // TypeScript and ESLint in production builds
  typescript: {
    ignoreBuildErrors: false,
  },
  eslint: {
    ignoreDuringBuilds: false,
  },
  
  // Output configuration
  // output: 'standalone', // Commented out for debugging
};

export default nextConfig;
