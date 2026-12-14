import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import { currentUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Aero Tennis Academy",
  description: "Play tennis with correct technique. Private and group tennis coaching for adults and kids at Universiti Malaya, PKNS Kelana Jaya and partner condos.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://aerotennisacademy.com"),
  icons: { icon: "/logo.png" },
  openGraph: { title: "Aero Tennis Academy", description: "Play tennis with correct technique.", images: ["/logo.png"] },
};
export const viewport: Viewport = { themeColor: "#06170f", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser().catch(() => null);
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Archivo:ital,wght@0,600;0,800;1,800&family=Inter:wght@400;500;600&display=swap" rel="stylesheet" />
      </head>
      <body>
        <nav>
          <div className="wrap">
            <Link className="logo" href="/"><img src="/logo.png" alt="Aero Tennis Academy" /></Link>
            <div className="links">
              <a href="/#services">Services</a><a href="/#coaches">Coaches</a><a href="/#programs">Programs</a>
              <a href="/#locations">Locations</a>
              {user ? <Link href="/account">My account</Link> : <Link href="/login">Log in</Link>}
            </div>
            <Link className="btn" href="/book">Book now</Link>
          </div>
        </nav>
        {children}
        <footer className="band" style={{ paddingBlock: 40 }}>
          <div className="wrap">
            <img src="/logo.png" alt="Aero Tennis Academy" />
            <span style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
              <a href="/#services">Services</a><a href="/#coaches">Coaches</a><a href="/#programs">Programs</a>
              <a href="/#locations">Locations</a><Link href={user ? "/account" : "/login"}>{user ? "My account" : "Log in"}</Link>
            </span>
            <span>© {new Date().getFullYear()} Aero Tennis Academy</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
