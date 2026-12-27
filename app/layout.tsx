import type { Metadata } from "next"
import "@fontsource-variable/plus-jakarta-sans"
import "@xyflow/react/dist/style.css"
import "./globals.css"
import { ThemeProvider } from "next-themes"
import { Toaster } from "@/components/ui/sonner"

const title = "Satu Keluarga — Silsilah Keluarga"
const description = "Kenali kerabat dan telusuri hubungan keluarga dari generasi ke generasi."

export const metadata: Metadata = {
  metadataBase: new URL("https://satukeluarga.web.id"),
  title,
  description,
  robots: "noindex, nofollow",
  openGraph: {
    type: "website",
    siteName: "Satu Keluarga",
    locale: "id_ID",
    url: "./",
    title,
    description,
  },
  twitter: { card: "summary_large_image" },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="id" suppressHydrationWarning>
    <body>
      <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
        {children}
        <Toaster position="top-center" closeButton />
      </ThemeProvider>
    </body>
  </html>
}
