import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'

const inter = Inter({ subsets: ['latin'] })

export const viewport: Viewport = {
  themeColor: '#09090b',
}

export const metadata: Metadata = {
  title: 'Tokenflow',
  description: 'Digital queue management system',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Tokenflow',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className="font-sans">
      <head>
        <link rel="manifest" href="/manifest.json" />
      </head>
      <body className={`${inter.className} bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50 antialiased overflow-x-hidden`}>
        {children}
      </body>
    </html>
  )
}
