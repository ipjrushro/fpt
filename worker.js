import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const app = require('./server.js');

class NodeRequestShim {
  constructor(request, bodyText) {
    this.method = request.method;
    const parsedUrl = new URL(request.url);
    this.url = parsedUrl.pathname + parsedUrl.search;
    this.headers = Object.fromEntries(request.headers.entries());
    this._bodyText = bodyText;
    this._listeners = {};
    this._dispatched = false;
  }
  on(event, callback) {
    (this._listeners[event] ||= []).push(callback);
    if (event === 'end' && !this._dispatched) {
      this._dispatched = true;
      queueMicrotask(() => {
        if (this._bodyText) {
          const chunk = this._bodyText;
          for (const fn of this._listeners.data || []) fn(chunk);
        }
        for (const fn of this._listeners.end || []) fn();
      });
    }
    return this;
  }
  destroy() {}
}

class NodeResponseShim {
  constructor() {
    this.status = 200;
    this.headers = new Headers();
    this.headersSent = false;
    this.body = null;
  }
  writeHead(status, headers = {}) {
    this.status = status;
    for (const [key, value] of Object.entries(headers)) {
      if (value !== undefined && value !== null) this.headers.set(key, String(value));
    }
    this.headersSent = true;
    return this;
  }
  end(body = null) {
    if (body instanceof ArrayBuffer || ArrayBuffer.isView(body)) this.body = body;
    else if (body === null || body === undefined) this.body = null;
    else this.body = String(body);
  }
  toResponse() {
    return new Response(this.body, { status: this.status, headers: this.headers });
  }
}

export default {
  async fetch(request, env, ctx) {
    const bodyText = ['GET', 'HEAD'].includes(request.method) ? '' : await request.clone().text();
    const req = new NodeRequestShim(request, bodyText);
    const res = new NodeResponseShim();
    try {
      await app.handleRequest(req, res, { ...env, requestOrigin: new URL(request.url).origin });
      return res.toResponse();
    } catch (error) {
      console.error('FairPlay Worker request error:', error);
      return Response.json({ error: 'Eroare internă.' }, { status: 500 });
    }
  },

  async scheduled(controller, env, ctx) {
    ctx.waitUntil(app.syncScheduledEvents(env));
  }
};
