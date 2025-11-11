// Helper para consumir la API backend
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export function getToken(): string | null {
  return localStorage.getItem('app_token');
}

export function setToken(token: string) {
  localStorage.setItem('app_token', token);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('auth-changed'));
  }
}

export function clearToken() {
  localStorage.removeItem('app_token');
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('auth-changed'));
  }
}

type HeaderMap = Record<string, string>;

async function request(path: string, options: RequestInit = {}) {
  const baseHeaders: HeaderMap = { 'Content-Type': 'application/json' };
  const extra = (options.headers && typeof options.headers === 'object') ? options.headers as HeaderMap : {};
  const headers: HeaderMap = { ...baseHeaders, ...extra };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  if (!res.ok) {
    let msg = res.statusText;
    try {
      const data = await res.json();
      msg = data.error || msg;
    } catch {
      // ignore body parse errors
    }
    throw new Error(msg);
  }
  try {
    return await res.json();
  } catch {
    return null;
  }
}

export type ProfileUpdate = Partial<{
  nombre: string;
  apellido: string;
  sexo: 'male' | 'female' | 'otro';
  edad: number;
  peso_kg: number;
  altura_cm: number;
  zona_lesion: string;
}>;

export type MetricInput = {
  peso_kg: number;
  altura_cm: number;
  sexo: 'male' | 'female';
  edad: number;
  tmb?: number;
  calorias_diarias?: number;
};

export const api = {
  signup: (nombre: string, email: string, password: string) => request('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({ nombre, email, password }),
  }),
  login: (email: string, password: string) => request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  }),
  me: async () => {
    try { return await request('/api/auth/me'); } catch { return null; }
  },
  getProfile: () => request('/api/perfiles/me'),
  updateProfile: (updates: ProfileUpdate) => request('/api/perfiles/me', {
    method: 'PUT',
    body: JSON.stringify(updates),
  }),
  addMetric: (metric: MetricInput) => request('/api/metricas', {
    method: 'POST',
    body: JSON.stringify(metric),
  }),
  getRoutines: (zona: string) => request(`/api/rutinas?zona=${encodeURIComponent(zona)}`),
  getTodayRoutineProgress: () => request('/api/progreso/today'),
  markRoutine: (rutina_id: string) => request('/api/progreso', {
    method: 'POST',
    body: JSON.stringify({ rutina_id }),
  }),
  getTodayWater: () => request('/api/hidratacion/today'),
  initTodayWater: (meta_vasos: number) => request('/api/hidratacion/today', {
    method: 'POST',
    body: JSON.stringify({ meta_vasos }),
  }),
  updateTodayWater: (vasos_consumidos: number) => request('/api/hidratacion/today', {
    method: 'PUT',
    body: JSON.stringify({ vasos_consumidos }),
  }),
  generateRecipes: (calorieGoal: number, injuryZone: string) => request('/api/recetas', {
    method: 'POST',
    body: JSON.stringify({ calorieGoal, injuryZone }),
  }),
};

export type ApiUser = { id: string; email: string; nombre?: string };
