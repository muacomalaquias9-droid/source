(function () {
  class ApiError extends Error {
    constructor(status, payload) {
      const e = (payload && payload.erro) || {};
      super(e.mensagem || 'Erro de comunicacao');
      this.status = status;
      this.code = e.codigo || 'erro';
      this.fields = e.campos || null;
    }
  }

  class Api {
    constructor() {
      const meta = document.querySelector('meta[name="csrf-token"]');
      this.csrf = meta ? meta.content : '';
    }

    setCsrf(token) {
      this.csrf = token;
      const meta = document.querySelector('meta[name="csrf-token"]');
      if (meta) meta.content = token;
    }

    async request(method, url, body, extra) {
      const headers = Object.assign({ Accept: 'application/json', 'X-CSRF-Token': this.csrf }, extra && extra.headers);
      const init = { method, headers, credentials: 'same-origin' };
      if (body instanceof Blob || body instanceof ArrayBuffer) init.body = body;
      else if (body !== undefined) { headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(body); }
      const res = await fetch(url, init);
      let data = null;
      try { data = await res.json(); } catch (e) { data = null; }
      if (!res.ok || (data && data.ok === false)) throw new ApiError(res.status, data);
      return data;
    }

    get(url) { return this.request('GET', url); }
    post(url, body) { return this.request('POST', url, body === undefined ? {} : body); }
    put(url, body) { return this.request('PUT', url, body); }
    patch(url, body) { return this.request('PATCH', url, body); }
    del(url) { return this.request('DELETE', url); }
    upload(url, file, name) { return this.request('POST', url, file, { headers: { 'Content-Type': file.type || 'application/octet-stream', 'X-Nome': encodeURIComponent(name || file.name || 'ficheiro') } }); }
  }

  window.ApiError = ApiError;
  window.api = new Api();
})();
