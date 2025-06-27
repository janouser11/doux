'use client';

import { SessionProvider } from 'next-auth/react';
import { ApiCountProvider } from '@/contexts/ApiCountContext';

export default function AuthSessionProvider({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <ApiCountProvider>{children}</ApiCountProvider>
    </SessionProvider>
  );
}
