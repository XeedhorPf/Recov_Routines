import { useState, useEffect } from 'react';
import { getCurrentUser } from '../lib/auth';

export interface AppUser {
  id: string;
  email: string;
  nombre?: string;
  plan?: 'free' | 'premium';
}

export function useAuth() {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      const u = await getCurrentUser();
      if (mounted) {
        setUser(u);
        setLoading(false);
      }
    };
    load();
    const handler = () => load();
    window.addEventListener('auth-changed', handler);
    return () => {
      mounted = false;
      window.removeEventListener('auth-changed', handler);
    };
  }, []);

  return { user, loading };
}
