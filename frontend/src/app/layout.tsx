import { ClerkProvider } from "@clerk/nextjs";
import { clerkAppearance } from "../lib/clerkAppearance";
import type { Metadata } from "next";
import { connection } from "next/server";
import "@fontsource-variable/manrope";
import { Navbar, Footer } from "../components/SiteChrome";
import "./globals.css";
import "./site.css";
import "./accounts.css";

export const metadata: Metadata = {
  title: { default: "HireFlow | Resume analysis and rewriting", template: "%s | HireFlow" },
  description: "Compare your resume with a job description, find missing keywords and review a tailored rewrite.",
  openGraph: {
    title: "HireFlow | Resume analysis and rewriting",
    description: "Find what matches, review gaps and refine your experience for the role.",
    type: "website",
    siteName: "HireFlow",
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await connection();
  return <html lang="en">
    <body>
      <ClerkProvider dynamic appearance={clerkAppearance} signInUrl="/sign-in" signUpUrl="/sign-up"
        localization={{ signIn: { start: { title: "Sign in to HireFlow", subtitle: "Access your profile and settings" } } }}
        signInForceRedirectUrl="/profile" signUpForceRedirectUrl="/profile" afterSignOutUrl="/">
        <a className="skip-link" href="#content">Skip to content</a>
        <Navbar/>
        <div id="content" tabIndex={-1}>{children}</div>
        <Footer/>
      </ClerkProvider>
    </body>
  </html>;
}
