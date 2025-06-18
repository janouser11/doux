/**
 * Tasks page - Mobile/tablet dedicated view for task management
 * Desktop users are redirected to the main split view
 */

import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-nextauth';
import { redirect } from 'next/navigation';
import { TasksPageClient } from '@/components/TasksPageClient';

export default async function TasksPage() {
  const session = await getServerSession(authOptions);

  // Redirect to sign-in if not authenticated
  if (!session?.user?.tenant_id) {
    redirect('/auth/signin');
  }

  return <TasksPageClient session={session} />;
}
