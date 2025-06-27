import { Metadata } from 'next';
import { UpgradePage } from '@/components/UpgradePage';

export const metadata: Metadata = {
  title: 'Upgrade to Doux Pro',
  description: 'Get 10x more AI operations and unlock premium features',
};

export default function Upgrade() {
  return <UpgradePage />;
}
