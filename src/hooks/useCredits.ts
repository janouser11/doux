import { useEffect } from 'react';
import { useCreditStore } from '@/stores/creditStore';

export function useCredits() {
  const {
    creditStatus,
    loading,
    error,
    showUpgradePrompt,
    fetchCreditStatus,
    setShowUpgradePrompt,
    useCredit,
  } = useCreditStore();

  useEffect(() => {
    // Fetch credit status on mount
    fetchCreditStatus();

    // Refresh credit status on window focus
    const handleFocus = () => {
      fetchCreditStatus();
    };

    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [fetchCreditStatus]);

  const checkCredits = async (): Promise<boolean> => {
    if (!creditStatus) {
      await fetchCreditStatus();
      const status = useCreditStore.getState().creditStatus;
      return status?.can_use_ai ?? false;
    }
    return creditStatus.can_use_ai;
  };

  const consumeCredit = async (): Promise<boolean> => {
    const canUse = await checkCredits();
    if (!canUse) {
      setShowUpgradePrompt(true);
      return false;
    }
    const creditStore = useCreditStore.getState();
    return await creditStore.useCredit();
  };

  return {
    creditStatus,
    loading,
    error,
    showUpgradePrompt,
    setShowUpgradePrompt,
    checkCredits,
    consumeCredit,
    refreshCredits: fetchCreditStatus,
  };
}
