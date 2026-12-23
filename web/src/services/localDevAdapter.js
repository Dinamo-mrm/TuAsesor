/**
 * Adaptador HTTP local para pruebas en 127.0.0.1 con scripts/dev_server.mjs.
 * - Solo se activa en localhost/127.0.0.1 cuando Firebase Cloud aún no está vinculado
 *   y dev_server.mjs confirma localAuth: true.
 * - Mantiene autenticación real con contraseña verificada en servidor (scrypt),
 *   token de sesión revocable en logout (Fix P0) y cero PII en localStorage.
 */

const TOKEN_KEY = '__ta_local_session_token__';

function getToken() {
  try {
    return sessionStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

function setToken(tok) {
  try {
    if (tok) sessionStorage.setItem(TOKEN_KEY, tok);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // Ignorar
  }
}

async function reqJson(url, { method = 'GET', body = undefined } = {}) {
  const token = getToken();
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const resp = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data.error || `Error local (${resp.status})`);
  }
  return data;
}

function makeUserWrapper(profile) {
  if (!profile) return null;
  return {
    uid: profile.uid,
    email: profile.email || profile.username || '',
    displayName: profile.nombre || profile.username || 'Usuario',
    getIdToken: async () => getToken(),
    getIdTokenResult: async () => ({ claims: { rol: profile.rol || 'usuario' } }),
  };
}

export function createLocalDevBackend() {
  const listeners = new Set();

  const notify = (profile) => {
    const user = makeUserWrapper(profile);
    for (const cb of listeners) cb(user);
  };

  return {
    onAuthStateChanged(cb) {
      listeners.add(cb);
      const token = getToken();
      if (!token) {
        setTimeout(() => cb(null), 0);
        return;
      }
      reqJson('/api/local/me')
        .then((res) => cb(makeUserWrapper(res.profile)))
        .catch(() => {
          setToken('');
          cb(null);
        });
    },

    async signInWithEmailAndPassword(identifier, password) {
      const res = await reqJson('/api/local/login', {
        method: 'POST',
        body: { identifier, password },
      });
      setToken(res.token);
      const user = makeUserWrapper(res.profile);
      notify(res.profile);
      return { user };
    },

    async sendPasswordResetEmail() {
      throw new Error('En modo pruebas locales solicita el cambio de clave al administrador root.');
    },

    async signOut() {
      try {
        if (getToken()) {
          await reqJson('/api/local/logout', { method: 'POST', body: {} });
        }
      } finally {
        setToken('');
        notify(null);
      }
    },

    async getProfile() {
      const res = await reqJson('/api/local/me');
      return res.profile;
    },

    async updateProfile(_uid, patch) {
      const res = await reqJson('/api/local/profile', { method: 'PATCH', body: patch });
      return res.profile;
    },

    async listTasks() {
      const res = await reqJson('/api/local/tasks');
      return res.items || [];
    },

    async createTask(_uid, titulo, prioridad) {
      const res = await reqJson('/api/local/tasks', { method: 'POST', body: { titulo, prioridad } });
      return res.item;
    },

    async toggleTask(_uid, id, completada) {
      await reqJson(`/api/local/tasks/${encodeURIComponent(id)}`, { method: 'PATCH', body: { completada } });
    },

    async deleteTask(_uid, id) {
      await reqJson(`/api/local/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' });
    },

    async listWellness() {
      const res = await reqJson('/api/local/wellness');
      return res.items || [];
    },

    async saveWellness(_uid, payload) {
      const res = await reqJson('/api/local/wellness', { method: 'POST', body: payload });
      return res.item;
    },

    async listAccounting() {
      const res = await reqJson('/api/local/accounting');
      return res.items || [];
    },

    async createAccounting(payload) {
      const res = await reqJson('/api/local/accounting', { method: 'POST', body: payload });
      return res.item;
    },

    async updateAccountingStatus(id, estado) {
      await reqJson(`/api/local/accounting/${encodeURIComponent(id)}`, { method: 'PATCH', body: { estado } });
    },

    async listVault() {
      const res = await reqJson('/api/local/vault');
      return res.items || [];
    },

    async createVault(payload) {
      const res = await reqJson('/api/local/vault', { method: 'POST', body: payload });
      return res.item;
    },

    async deleteVault(id) {
      await reqJson(`/api/local/vault/${encodeURIComponent(id)}`, { method: 'DELETE' });
    },

    async listQuestions() {
      const res = await reqJson('/api/local/questions');
      return res.items || [];
    },

    async listResults() {
      const res = await reqJson('/api/local/results');
      return res.items || [];
    },

    async listAppointments() {
      const res = await reqJson('/api/local/appointments');
      return res.items || [];
    },

    async createAppointment(payload) {
      const res = await reqJson('/api/local/appointments', { method: 'POST', body: payload });
      return res.item;
    },

    async cancelAppointment(id) {
      await reqJson(`/api/local/appointments/${encodeURIComponent(id)}`, { method: 'PATCH', body: { estado: 'cancelada' } });
    },

    async listUsers() {
      const res = await reqJson('/api/local/users');
      return res.items || [];
    },

    async listPayments() {
      const res = await reqJson('/api/local/payments');
      return res.items || [];
    },

    async createPayment(payload) {
      const res = await reqJson('/api/local/payments', { method: 'POST', body: payload });
      return res.item || res;
    },

    async updatePaymentStatus(id, estado, mpPaymentId = '') {
      await reqJson(`/api/local/payments/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: { estado, mpPaymentId },
      });
    },

    async listNews() {
      const res = await reqJson('/api/local/news');
      return res.items || [];
    },

    async createNews(payload) {
      const res = await reqJson('/api/local/news', { method: 'POST', body: payload });
      return res.item;
    },

    async getHabitConfig() {
      const res = await reqJson('/api/local/habits');
      return res.item || null;
    },

    async saveHabitConfig(_uid, payload) {
      const res = await reqJson('/api/local/habits', { method: 'PUT', body: payload });
      return res.item;
    },

    async listSocialProfiles() {
      const res = await reqJson('/api/local/social/profiles');
      return res.items || [];
    },

    async upsertSocialProfile(_uid, payload) {
      const res = await reqJson('/api/local/social/profile', { method: 'PUT', body: payload });
      return res.item;
    },

    async listSocialConnections() {
      const res = await reqJson('/api/local/social/connections');
      return res.items || [];
    },

    async createSocialConnection(payload) {
      const res = await reqJson('/api/local/social/connections', { method: 'POST', body: payload });
      return res.item;
    },

    async acceptSocialConnection(id) {
      const res = await reqJson(`/api/local/social/connections/${encodeURIComponent(id)}`, { method: 'PATCH', body: { estado: 'aceptada' } });
      return res.item;
    },

    async listSocialPosts() {
      const res = await reqJson('/api/local/social/posts');
      return res.items || [];
    },

    async createSocialPost(payload) {
      const res = await reqJson('/api/local/social/posts', { method: 'POST', body: payload });
      return res.item;
    },

    async applaudSocialPost(id) {
      const res = await reqJson(`/api/local/social/posts/${encodeURIComponent(id)}`, { method: 'PATCH', body: {} });
      return res.item;
    },

    async listAdvisorEvaluations(uid) {
      const res = await reqJson(`/api/local/advisor-evals?uid=${encodeURIComponent(uid)}`);
      return res.items || [];
    },

    async createAdvisorEvaluation(uid, payload) {
      const res = await reqJson('/api/local/advisor-evals', {
        method: 'POST',
        body: { ...payload, usuarioId: uid },
      });
      return res.item;
    },

    async deleteAdvisorEvaluation(uid, evalId) {
      await reqJson(`/api/local/advisor-evals/${encodeURIComponent(uid)}/${encodeURIComponent(evalId)}`, {
        method: 'DELETE',
      });
    },
  };
}
