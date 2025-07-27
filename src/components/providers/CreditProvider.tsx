'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useCreditStore } from '@/stores/creditStore';
import { UpgradePrompt } from '@/components/ui/UpgradePrompt';

export function CreditProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { creditStatus, showUpgradePrompt, setShowUpgradePrompt, fetchCreditStatus } =
    useCreditStore();

  useEffect(() => {
    // Initial fetch
    fetchCreditStatus();

    // Set up periodic refresh (every 5 minutes)
    const interval = setInterval(
      () => {
        fetchCreditStatus();
      },
      5 * 60 * 1000
    );

    return () => clearInterval(interval);
  }, []); // Only run once on mount

  return (
    <>
      {children}

      {/* Global upgrade prompt modal - don't show on upgrade or billing pages */}
      {showUpgradePrompt && creditStatus && pathname !== '/upgrade' && pathname !== '/billing' && (
        <UpgradePrompt
          variant="modal"
          creditsUsed={creditStatus.credits_used}
          dailyLimit={creditStatus.daily_limit}
          resetTime={creditStatus.reset_at}
          onClose={() => setShowUpgradePrompt(false)}
          onUpgrade={() => setShowUpgradePrompt(false)}
        />
      )}
    </>
  );
}
