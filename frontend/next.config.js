/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        {key:'X-Content-Type-Options', value:'nosniff'},
        {key:'X-Frame-Options', value:'DENY'},
        {key:'Referrer-Policy', value:'strict-origin-when-cross-origin'},
        {key:'Permissions-Policy', value:'camera=(), geolocation=(), microphone=(self)'},
        ...process.env.HIREFLOW_ORIGIN?.startsWith('https://') ?
          [{key:'Strict-Transport-Security', value:'max-age=31536000'}] : [],
      ],
    }];
  },
  outputFileTracingRoot: __dirname,
  devIndicators: false,
  async redirects() {
    return [
      { source: '/login', destination: '/sign-in', permanent: false },
      { source: '/register', destination: '/sign-up', permanent: false },
    ];
  },
}

module.exports = nextConfig
