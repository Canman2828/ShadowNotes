/** @type {import('next').NextConfig} */
const nextConfig = {
    // Don't use output: 'export' if you need API routes
    // output: 'export',
    
    // Optional: Fix the lockfile warning
    outputFileTracingRoot: __dirname,
    
    // If using images
    images: {
      unoptimized: true
    }
  }
  
  module.exports = nextConfig
  