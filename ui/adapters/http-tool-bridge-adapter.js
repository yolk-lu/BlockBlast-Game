class HttpToolBridgeAdapter {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
  }

  setBaseUrl(baseUrl) {
    this.baseUrl = baseUrl;
  }

  async getState() {
    return this.#request("GET", "/state");
  }

  async newTurn() {
    return this.#request("POST", "/new-turn", {});
  }

  async place(payload) {
    return this.#request("POST", "/place", payload);
  }

  async #request(method, path, body) {
    const resolvedBase = new URL(this.baseUrl, window.location.origin).toString().replace(/\/$/, "");
    const options = {
      method,
      headers: { "Content-Type": "application/json" }
    };
    if (body !== undefined) {
      options.body = JSON.stringify(body);
    }

    const res = await fetch(`${resolvedBase}${path}`, options);
    if (!res.ok) {
      const raw = await res.text();
      let payload = null;
      try {
        payload = raw ? JSON.parse(raw) : null;
      } catch (_err) {
        payload = null;
      }

      const message = payload && payload.error
        ? `HTTP ${res.status}: ${payload.error}`
        : `HTTP ${res.status}: ${raw}`;
      const error = new Error(message);
      error.status = res.status;
      error.payload = payload;
      throw error;
    }
    return res.json();
  }
}

globalThis.HttpToolBridgeAdapter = HttpToolBridgeAdapter;
