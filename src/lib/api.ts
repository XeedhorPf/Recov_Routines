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
  upgradePlan: () => request('/api/billing/upgrade', { method: 'POST' }),
  getProfile: () => request('/api/perfiles/me'),
  updateProfile: (updates: ProfileUpdate) => request('/api/perfiles/me', {
    method: 'PUT',
    body: JSON.stringify(updates),
  }),
  addMetric: (metric: MetricInput) => request('/api/metricas', {
    method: 'POST',
    body: JSON.stringify(metric),
  }),
  getRoutines: (zona: string, intensidad?: 'ligera' | 'normal') => {
    const qs = new URLSearchParams({ zona });
    if (intensidad) qs.set('intensidad', intensidad);
    return request(`/api/rutinas?${qs.toString()}`);
  },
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
  generateRecipesWithRestrictions: (calorieGoal: number, injuryZone: string, restrictions: string[]) => request('/api/recetas', {
    method: 'POST',
    body: JSON.stringify({ calorieGoal, injuryZone, restrictions }),
  }),
  generateWeeklyMealPlan: (calorieGoal: number, injuryZone: string, restrictions: string[]) => request('/api/recetas/plan-semanal', {
    method: 'POST',
    body: JSON.stringify({ calorieGoal, injuryZone, restrictions }),
  }),
  getTodaySymptoms: () => request('/api/sintomas/today'),
  saveTodaySymptoms: (data: { dolor: number; rigidez?: number; fatiga?: number; notas?: string }) => request('/api/sintomas/today', {
    method: 'POST',
    body: JSON.stringify(data),
  }),
  getSymptomsHistory: (days = 30) => request(`/api/sintomas/history?days=${days}`),
  getReportSummary: (days = 30) => request(`/api/report/summary?days=${days}`),
  startAdaptiveProgram: (zona_lesion: string, semanas_total?: number) => request('/api/adaptativo/start', {
    method: 'POST',
    body: JSON.stringify({ zona_lesion, semanas_total }),
  }),
  getAdaptiveProgramState: () => request('/api/adaptativo/state'),
};

export type ApiUser = { id: string; email: string; nombre?: string; plan?: 'free' | 'premium' };
