import { useState, useEffect } from 'react';
import { api } from '../lib/api';
import type { AppUser } from './useAuth';

export interface Profile {
  id_perfil: string;
  nombre: string;
  apellido: string;
  sexo: string;
  edad: number | null;
  peso_kg: number | null;
  altura_cm: number | null;
  zona_lesion: string;
}

export function useProfile(user: AppUser | null) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      setLoading(false);
      return;
    }

    (async () => {
      const data = await api.getProfile();
      setProfile(data);

      setLoading(false);
    })();
  }, [user]);

  const updateProfile = async (updates: Partial<Profile>) => {
    if (!user) return;

  const data = await api.updateProfile(updates as unknown as import('../lib/api').ProfileUpdate);
    if (data) setProfile(data);
    return { data, error: null } as const;
  };

  return { profile, loading, updateProfile };
}
