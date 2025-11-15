import { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import { Droplet, Minus, Plus } from 'lucide-react';

export function WaterTracker() {
  const [cupsToday, setCupsToday] = useState(0);
  const [loading, setLoading] = useState(true);
  const [goalCups] = useState(8);

  useEffect(() => {
    const loadWaterIntake = async () => {
      const data = await api.getTodayWater();
      if (data && typeof data.vasos_consumidos === 'number') {
        setCupsToday(data.vasos_consumidos);
      } else {
        await api.initTodayWater(goalCups);
        setCupsToday(0);
      }

      setLoading(false);
    };

    loadWaterIntake();
  }, [goalCups]);

  const addCup = async () => {
    const newCups = Math.min(cupsToday + 1, goalCups + 4);
    await api.updateTodayWater(newCups);

    setCupsToday(newCups);
  };

  const removeCup = async () => {
    const newCups = Math.max(cupsToday - 1, 0);
    await api.updateTodayWater(newCups);

    setCupsToday(newCups);
  };

  const percentage = Math.min((cupsToday / goalCups) * 100, 100);

  if (loading) {
    return <div className="card animate-pulse space-y-4">
      <div className="h-6 w-40 bg-slate-200 dark:bg-slate-700 rounded" />
      <div className="h-3 w-full bg-slate-200 dark:bg-slate-700 rounded" />
      <div className="grid grid-cols-3 gap-3">
        <div className="h-10 bg-slate-200 dark:bg-slate-700 rounded" />
        <div className="h-10 bg-slate-200 dark:bg-slate-700 rounded" />
        <div className="h-10 bg-slate-200 dark:bg-slate-700 rounded" />
      </div>
    </div>;
  }

  return (
    <div className="card space-y-6 relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none opacity-40 bg-[radial-gradient(circle_at_20%_20%,rgba(29,135,255,0.15),transparent_60%),radial-gradient(circle_at_80%_40%,rgba(0,107,230,0.12),transparent_55%)]" />
      <div className="relative flex items-center gap-3 mb-2">
        <div className="p-2.5 rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-md">
          <Droplet size={22} />
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">Hidratación Diaria</h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">Mantente constante para optimizar tu recuperación</p>
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <p className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {cupsToday} / {goalCups} vasos
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-400">{Math.round(percentage)}%</p>
        </div>

        <div className="progress-track overflow-hidden">
          <div className="progress-fill transition-all duration-500" style={{ width: `${percentage}%` }} />
        </div>

        <div className="grid grid-cols-3 gap-3">
          <button
            onClick={removeCup}
            disabled={cupsToday === 0}
            className="btn-outline py-2 flex items-center justify-center disabled:opacity-40"
            aria-label="Quitar vaso"
          >
            <Minus size={18} />
          </button>

          <div className="rounded-lg flex items-center justify-center bg-gradient-to-br from-brand-100 to-brand-200 dark:from-brand-900/40 dark:to-brand-800/30 border border-brand-200/70 dark:border-brand-800/50">
            <Droplet className="text-brand-700 dark:text-brand-300" size={30} />
          </div>

            <button
              onClick={addCup}
              disabled={cupsToday >= goalCups + 4}
              className="btn-primary py-2 flex items-center justify-center disabled:opacity-50"
              aria-label="Agregar vaso"
            >
              <Plus size={18} />
            </button>
        </div>

        {cupsToday >= goalCups && (
          <div className="rounded-lg bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800 p-3 text-center">
            <p className="text-green-700 dark:text-green-300 font-medium text-sm">¡Felicidades! Completaste tu meta</p>
          </div>
        )}
      </div>
    </div>
  );
}
