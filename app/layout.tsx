import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Doneish',
  description: '一件件搞定',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="zh-CN">
      <body className="bg-neutral-50 text-neutral-900 antialiased dark:bg-neutral-950 dark:text-neutral-100">
        {children}
      </body>
    </html>
  )
}
