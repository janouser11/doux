import { v4 as uuidv4 } from 'uuid';

/**
 * Mock NextAuth session for tests
 */
export function createMockSession(overrides?: any) {
  const tenantId = uuidv4(); // Generate valid UUID for tenant ID
  const userId = uuidv4();
  
  return {
    user: {
      id: userId,
      email: 'test@example.com',
      name: 'Test User',
      tenant_id: tenantId,
      ...overrides?.user,
    },
    expires: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    ...overrides,
  };
}

/**
 * Mock getServerSession for API route tests
 */
export function mockGetServerSession(session?: any) {
  const mockSession = session || createMockSession();
  
  return jest.fn().mockResolvedValue(mockSession);
}