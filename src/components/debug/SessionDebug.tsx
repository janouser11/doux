'use client'

import { Session } from 'next-auth'

interface SessionDebugProps {
  session: Session
}

export function SessionDebug({ session }: SessionDebugProps) {
  // Only show in development
  if (process.env.NODE_ENV === 'production') {
    return null
  }

  return (
    <div className="fixed top-4 left-4 bg-black text-white p-2 text-xs rounded max-w-xs z-50 opacity-80">
      <div className="font-bold mb-1">Session Debug:</div>
      <div>Name: {session.user.name}</div>
      <div>Email: {session.user.email}</div>
      <div>Image: {session.user.image ? '✅ Present' : '❌ Missing'}</div>
      {session.user.image && (
        <div className="mt-1 break-all">
          URL: {session.user.image.substring(0, 50)}...
        </div>
      )}
      <div>Tenant: {session.user.tenant_id}</div>
    </div>
  )
}