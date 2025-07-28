// Mock for next-auth providers
const GoogleProvider = jest.fn(() => ({
  id: 'google',
  name: 'Google',
  type: 'oauth',
  clientId: 'test-client-id',
  clientSecret: 'test-client-secret',
}));

const CredentialsProvider = jest.fn(() => ({
  id: 'credentials',
  name: 'Credentials',
  type: 'credentials',
  credentials: {},
  authorize: jest.fn().mockResolvedValue({
    id: 'test-user-id',
    email: 'test@example.com',
    name: 'Test User',
  }),
}));

// Export as both named and default exports
module.exports = CredentialsProvider;
module.exports.default = CredentialsProvider;
module.exports.GoogleProvider = GoogleProvider;
module.exports.CredentialsProvider = CredentialsProvider;