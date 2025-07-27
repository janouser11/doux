// Mock for isows WebSocket library
module.exports = {
  WebSocket: class MockWebSocket {
    constructor(url) {
      this.url = url;
      this.readyState = 0; // CONNECTING
      this.onopen = null;
      this.onclose = null;
      this.onerror = null;
      this.onmessage = null;
      
      // Simulate connection
      setTimeout(() => {
        this.readyState = 1; // OPEN
        if (this.onopen) this.onopen();
      }, 0);
    }
    
    send(data) {
      // Mock send
    }
    
    close() {
      this.readyState = 3; // CLOSED
      if (this.onclose) this.onclose();
    }
  }
};