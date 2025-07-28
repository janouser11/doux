/**
 * Setup authentication mocks for integration tests
 */

export function setupAuthMocks() {
  // Use a static tenant ID to avoid circular dependencies
  const testTenantId = '11111111-1111-1111-1111-111111111111';
  
  const mockSession = {
    user: {
      id: 'test-user-id',
      email: 'test@example.com',
      name: 'Test User',
      tenant_id: testTenantId,
    },
    expires: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
  };

  // Mock NextAuth
  jest.mock('next-auth', () => ({
    getServerSession: jest.fn().mockResolvedValue(mockSession),
  }));

  // Mock auth-nextauth
  jest.mock('@/lib/auth-nextauth', () => ({
    authOptions: {},
    requireAuthentication: jest.fn((session) => {
      if (!session?.user?.tenant_id) {
        throw new Error('Authentication required');
      }
      return session;
    }),
  }));

  return { mockSession, testTenantId };
}