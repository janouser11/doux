// Mock for openid-client library to avoid ESM issues in Jest
module.exports = {
  Issuer: class Issuer {
    static discover = jest.fn().mockResolvedValue({
      Client: jest.fn().mockImplementation(() => ({
        authorizationUrl: jest.fn().mockReturnValue('https://mock-auth-url'),
        callback: jest.fn().mockResolvedValue({}),
        userinfo: jest.fn().mockResolvedValue({}),
      })),
    });
  },
  generators: {
    state: jest.fn().mockReturnValue('mock-state'),
    nonce: jest.fn().mockReturnValue('mock-nonce'),
    codeVerifier: jest.fn().mockReturnValue('mock-verifier'),
    codeChallenge: jest.fn().mockReturnValue('mock-challenge'),
  },
};
