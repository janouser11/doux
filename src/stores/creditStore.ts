import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface CreditStatus {
  credits_used: number;
  daily_limit: number;
  subscription_tier: 'free' | 'pro';
  reset_at: string;
  can_use_ai: boolean;
  remaining: number;
}

interface CreditStore {
  creditStatus: CreditStatus | null;
  loading: boolean;
  error: string | null;
  showUpgradePrompt: boolean;

  // Actions
  fetchCreditStatus: () => Promise<void>;
  updateCreditStatus: (status: Partial<CreditStatus>) => void;
  setShowUpgradePrompt: (show: boolean) => void;
  useCredit: () => Promise<boolean>;
}

export const useCreditStore = create<CreditStore>()(
  persist(
    (set, get) => ({
      creditStatus: null,
      loading: false,
      error: null,
      showUpgradePrompt: false,

      fetchCreditStatus: async () => {
        set({ loading: true, error: null });
        try {
          const response = await fetch('/api/user/credits');
          console.log('Credit API response:', response.status);
          if (response.ok) {
            const data = await response.json();
            console.log('Credit status data:', data);
            set({ creditStatus: data, loading: false });

            // Check if we should show upgrade prompt
            // Don't show on upgrade or billing pages
            const pathname = window.location.pathname;
            if (
              !data.can_use_ai &&
              data.subscription_tier === 'free' &&
              pathname !== '/upgrade' &&
              pathname !== '/billing'
            ) {
              console.log('Setting showUpgradePrompt to true');
              set({ showUpgradePrompt: true });
            } else {
              // Only set to false if user CAN use AI
              set({ showUpgradePrompt: false });
            }
          } else {
            throw new Error('Failed to fetch credit status');
          }
        } catch (error) {
          set({
            error: error instanceof Error ? error.message : 'Unknown error',
            loading: false,
          });
        }
      },

      updateCreditStatus: (status) => {
        const current = get().creditStatus;
        if (current) {
          set({ creditStatus: { ...current, ...status } });
        }
      },

      setShowUpgradePrompt: (show) => {
        console.log('creditStore.setShowUpgradePrompt called with:', show);
        set({ showUpgradePrompt: show });
        console.log('creditStore state after set:', get().showUpgradePrompt);
      },

      useCredit: async () => {
        const current = get().creditStatus;
        if (!current || !current.can_use_ai) {
          return false;
        }

        // Optimistically update
        set({
          creditStatus: {
            ...current,
            credits_used: current.credits_used + 1,
            remaining: current.remaining - 1,
            can_use_ai: current.remaining > 1,
          },
        });

        try {
          // This would call the use credit API
          // For now, we're just updating locally
          return true;
        } catch (error) {
          // Revert on error
          await get().fetchCreditStatus();
          return false;
        }
      },
    }),
    {
      name: 'credit-store',
      partialize: (state) => ({
        creditStatus: state.creditStatus,
        // Don't persist showUpgradePrompt - it should be dynamic based on user actions
      }),
    }
  )
);
