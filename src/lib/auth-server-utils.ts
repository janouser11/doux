import { cookies } from 'next/headers';
import { validateSession } from '@/lib/auth-server';

/**
 * Server-side authentication check for App Router components
 */
export async function getServerAuth(): Promise<{ isAuthenticated: boolean }> {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get('task_session');

    if (!sessionCookie?.value) {
      return { isAuthenticated: false };
    }

    const isValid = validateSession(sessionCookie.value);
    return { isAuthenticated: isValid };
  } catch (error) {
    console.error('Server auth check error:', error);
    return { isAuthenticated: false };
  }
}
