import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { Crown, Loader, TrendingUp } from 'lucide-react';

interface PremiumProgramProps { injuryZone: string; userPlan?: 'free' | 'premium'; }
interface Program { semanas_total: number; semana_actual: number; nivel_dificultad: number; zona_lesion: string; dias_consecutivos_exito: number; completado: number }
interface ProgramState { active: boolean; program?: Program }

export function PremiumProgram({ injuryZone, userPlan }: PremiumProgramProps) {
  const [state, setState] = useState<ProgramState | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');
  const [weeks, setWeeks] = useState(8);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const s = await api.getAdaptiveProgramState();
      setState(s);
    } catch {
      setError('Error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { if (userPlan === 'premium') load(); }, [userPlan]);

  const startProgram = async () => {
    if (!injuryZone) { setError('Selecciona primero una zona de lesión'); return; }
    setStarting(true);
    setError('');
    try {
      await api.startAdaptiveProgram(injuryZone, weeks);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al iniciar');
    } finally {
      setStarting(false);
    }
  };

  const upgrade = async () => {
    try {
      await api.upgradePlan();
      await load();
    } catch {
      setError('No se pudo actualizar el plan');
    }
  };

  if (userPlan !== 'premium') {
    return (
      <div className="card space-y-4">
        <div className="flex items-center gap-3">
          <Crown className="text-amber-500" />
          <h2 className="text-xl font-bold">Programa Adaptativo (Premium)</h2>
        </div>
        <p className="text-sm text-slate-600">Desbloquea un plan progresivo de 4-8 semanas que ajusta dificultad automáticamente según tu evolución y síntomas.</p>
        <ul className="text-sm list-disc list-inside space-y-1 text-slate-600">
          <li>Incrementos inteligentes tras días de buena recuperación</li>
          <li>Ajuste de carga basado en dolor y fatiga</li>
          <li>Mayor claridad y estructura para tu rehabilitación</li>
        </ul>
        <button onClick={upgrade} className="btn-primary">Actualizar a Premium</button>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>
    );
  }

  if (loading) {
    return <div className="card flex items-center gap-3"><Loader size={18} className="animate-spin" /> Cargando programa...</div>;
  }

  if (!state?.active) {
    return (
      <div className="card space-y-4">
        <div className="flex items-center gap-3">
          <TrendingUp className="text-brand-600" />
          <h2 className="text-xl font-bold">Iniciar Programa Adaptativo</h2>
        </div>
        <p className="text-sm text-slate-600">Crea tu plan progresivo (4-8 semanas). Se ajustará cada semana según tu registro de síntomas.</p>
        <div>
          <label className="text-sm font-medium">Duración (semanas)</label>
          <input type="number" min={4} max={8} value={weeks} onChange={(e)=>setWeeks(parseInt(e.target.value)||8)} className="w-24 ml-2 rounded border border-slate-300 p-1" />
        </div>
        <button disabled={starting} onClick={startProgram} className="btn-primary">{starting ? 'Creando...' : 'Iniciar Programa'}</button>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>
    );
  }

  if (!state?.program) {
    return (
      <div className="card space-y-2">
        <p className="text-sm text-slate-600">No hay datos del programa aún. Puedes intentar recargar.</p>
        <button onClick={load} className="btn-secondary">Recargar</button>
      </div>
    );
  }

  const p = state.program;
  const progresoPct = Math.round((p.semana_actual / p.semanas_total) * 100);

  return (
    <div className="space-y-6">
      <div className="card space-y-3">
        <div className="flex items-center gap-3">
          <Crown className="text-amber-500" />
          <h2 className="text-xl font-bold">Programa Adaptativo</h2>
        </div>
        <p className="text-sm text-slate-600">Semana {p.semana_actual} de {p.semanas_total}. Nivel dificultad: {p.nivel_dificultad}. Zona: {p.zona_lesion}</p>
        <div className="w-full h-3 rounded bg-slate-200 overflow-hidden">
          <div className="h-full bg-gradient-to-r from-brand-600 to-brand-700" style={{width: `${progresoPct}%`}} />
        </div>
        {p.dias_consecutivos_exito >= 7 && <p className="text-green-600 text-sm">¡Has desbloqueado un incremento de dificultad!</p>}
        {p.completado ? <p className="text-green-700 font-semibold">Programa completado 🎉</p> : null}
      </div>
      <div className="card space-y-2">
        <h3 className="font-semibold">¿Cómo funciona ahora?</h3>
        <p className="text-sm text-slate-600">Sigue registrando síntomas; tras 7 días sin dolor alto se incrementará el nivel para la siguiente semana.</p>
      </div>
    </div>
  );
}
