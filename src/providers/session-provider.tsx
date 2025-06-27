'use client';

import { SessionProvider } from 'next-auth/react';
import { ApiCountProvider } from '@/contexts/ApiCountContext';
import { DailyStatsProvider } from '@/contexts/DailyStatsContext';

export default function AuthSessionProvider({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <ApiCountProvider>
        <DailyStatsProvider>{children}</DailyStatsProvider>
      </ApiCountProvider>
    </SessionProvider>
  );
}
