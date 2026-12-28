import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { apiOrigin } from "./lib/sessionApi";

const local = ['http://localhost:3000', 'http://127.0.0.1:3000'];
const site = process.env.HIREFLOW_ORIGIN;
const requiresAccount = createRouteMatcher(['/analyze(.*)', '/interview(.*)']);

// Clerk supplies a fresh script nonce to Next.js for each rendered document.
export default clerkMiddleware(async (auth, request) => {
  if (requiresAccount(request)) await auth.protect();
}, request => ({
  authorizedParties: site ? [site] : local,
  ...(local.includes(request.nextUrl.origin) && process.env.CLERK_SECRET_KEY?.startsWith('sk_test_')
    ? { clockSkewInMs: 12000 } : {}),
  contentSecurityPolicy: {
    strict: true,
    directives: {
      'base-uri': ["'self'"],
      'object-src': ["'none'"],
      'frame-ancestors': ["'none'"],
      'img-src': ['data:', 'blob:'],
      'connect-src': [apiOrigin()],
    },
  },
}));

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
