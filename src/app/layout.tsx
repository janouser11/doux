import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Doux - Personal Task Manager',
  description: 'A conversational task manager powered by Claude AI',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}