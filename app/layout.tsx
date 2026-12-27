import type { Metadata } from "next"
import "@fontsource-variable/plus-jakarta-sans"
import "@xyflow/react/dist/style.css"
import "./globals.css"
import { ThemeProvider } from "next-themes"
import { Toaster } from "@/components/ui/sonner"

export const metadata: Metadata = { title: "Akar — Silsilah Keluarga", robots: "noindex, nofollow" }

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
