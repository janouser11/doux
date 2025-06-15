import type { Metadata } from 'next'
import './globals.css'
import AuthSessionProvider from '@/providers/session-provider'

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
      <body>
        <AuthSessionProvider>
          {children}
        </AuthSessionProvider>
      </body>
    </html>
  )
}