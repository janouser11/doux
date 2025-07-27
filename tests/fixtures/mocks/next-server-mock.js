// Mock for next/server to handle NextResponse in tests
class MockResponse {
  constructor(body, init = {}) {
    this.body = body;
    this.status = init.status || 200;
    this.statusText = init.statusText || 'OK';
    this.headers = new Map(Object.entries(init.headers || {}));
  }

  async json() {
    return typeof this.body === 'string' ? JSON.parse(this.body) : this.body;
  }
}

module.exports = {
  NextRequest: jest.fn((url, init) => ({
    url,
    method: init?.method || 'GET',
    headers: new Map(Object.entries(init?.headers || {})),
    json: async () => (init?.body ? JSON.parse(init.body) : {}),
  })),

  NextResponse: {
    json: (data, init = {}) => {
      const response = new MockResponse(JSON.stringify(data), {
        ...init,
        headers: {
          'content-type': 'application/json',
          ...(init.headers || {}),
        },
      });
      response.json = async () => data;
      return response;
    },
  },
};
