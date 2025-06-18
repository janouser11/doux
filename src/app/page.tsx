import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-nextauth';
import { redirect } from 'next/navigation';
import { HomeClient } from '@/components/HomeClient';

export default async function Home() {
  const session = await getServerSession(authOptions);

  // In test mode, create a mock session
  if (process.env.NODE_ENV === 'test' && process.env.TEST_MODE === 'true' && !session) {
    const mockSession = {
      user: {
        id: 'test-user-id',
        email: 'test@example.com',
        name: 'Test User',
        tenant_id: 'test-tenant-id',
      },
      expires: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    };
    return <HomeClient session={mockSession as any} />;
  }

  // Redirect to sign-in if not authenticated
  if (!session?.user?.tenant_id) {
    redirect('/auth/signin');
  }

  return <HomeClient session={session} />;
}
