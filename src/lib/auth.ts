import { api, setToken, clearToken } from './api';

export async function signUp(nombre: string, email: string, password: string) {
  const res = await api.signup(nombre, email, password);
  if (res?.token) setToken(res.token);
  return { data: res, error: null } as const;
}

export async function signIn(email: string, password: string) {
  const res = await api.login(email, password);
  if (res?.token) setToken(res.token);
  return { data: res, error: null } as const;
}

export async function signOut() {
  clearToken();
  return { error: null } as const;
}

export async function getCurrentUser() {
  try {
    const res = await api.me();
    return res?.user ?? null;
  } catch {
    return null;
  }
}
