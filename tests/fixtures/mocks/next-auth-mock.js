// Mock for next-auth and its providers
const mockSession = {
  user: {
    id: 'test-user-id',
    email: 'test@example.com',
    name: 'Test User',
    image: 'https://example.com/avatar.jpg',
    tenant_id: 'test-tenant-id',
  },
  expires: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
};

module.exports = {
  // NextAuth core
  NextAuth: jest.fn(() => ({
    handlers: { GET: jest.fn(), POST: jest.fn() },
    auth: jest.fn(),
    signIn: jest.fn(),
    signOut: jest.fn(),
  })),

  getServerSession: jest.fn().mockResolvedValue(mockSession),
  signIn: jest.fn().mockResolvedValue({ ok: true, url: '/dashboard' }),
  signOut: jest.fn().mockResolvedValue({ ok: true, url: '/auth/signin' }),

  // NextAuth options and types
  NextAuthOptions: {},
  Session: {},
  User: {},

  // Providers
  providers: {
    Google: jest.fn(() => ({
      id: 'google',
      name: 'Google',
      type: 'oauth',
      clientId: 'test-client-id',
      clientSecret: 'test-client-secret',
    })),
    Credentials: jest.fn(() => ({
      id: 'credentials',
      name: 'Credentials',
      type: 'credentials',
      credentials: {},
      authorize: jest.fn().mockResolvedValue({
        id: 'test-user-id',
        email: 'test@example.com',
        name: 'Test User',
      }),
    })),
  },

  // JWT and sessions
  JWT: {},

  // Auth options mock
  authOptions: {
    providers: [],
    callbacks: {
      signIn: jest.fn().mockResolvedValue(true),
      jwt: jest.fn().mockResolvedValue({ sub: 'test-user', tenant_id: 'test-tenant' }),
      session: jest.fn().mockResolvedValue(mockSession),
    },
    pages: {
      signIn: '/auth/signin',
      error: '/auth/error',
    },
  },

  // Helper functions
  getTenantId: jest.fn().mockReturnValue('test-tenant-id'),
  isAuthenticated: jest.fn().mockReturnValue(true),
  requireAuthentication: jest.fn().mockReturnValue(mockSession),
};
