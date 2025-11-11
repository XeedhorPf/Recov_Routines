import { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import { Droplet } from 'lucide-react';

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
    return <div className="bg-white rounded-xl shadow-lg p-6">Cargando...</div>;
  }

  return (
    <div className="bg-white rounded-xl shadow-lg p-6 space-y-6">
      <div className="flex items-center gap-3 mb-6">
        <Droplet className="text-blue-500" size={28} />
        <h2 className="text-2xl font-bold text-gray-900">Hidratación Diaria</h2>
      </div>

      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <p className="text-lg font-semibold text-gray-900">
            {cupsToday} / {goalCups} vasos
          </p>
          <p className="text-sm text-gray-600">{Math.round(percentage)}%</p>
        </div>

        <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
          <div
            className="bg-gradient-to-r from-blue-400 to-blue-600 h-full rounded-full transition-all duration-300"
            style={{ width: `${percentage}%` }}
          />
        </div>

        <div className="grid grid-cols-3 gap-3">
          <button
            onClick={removeCup}
            disabled={cupsToday === 0}
            className="bg-red-50 hover:bg-red-100 disabled:bg-gray-100 text-red-600 disabled:text-gray-400 font-semibold py-2 rounded-lg transition-colors"
          >
            −
          </button>

          <div className="bg-blue-50 rounded-lg flex items-center justify-center">
            <Droplet className="text-blue-600" size={32} />
          </div>

          <button
            onClick={addCup}
            disabled={cupsToday >= goalCups + 4}
            className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white font-semibold py-2 rounded-lg transition-colors"
          >
            +
          </button>
        </div>

        {cupsToday >= goalCups && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-center">
            <p className="text-green-700 font-medium">¡Felicidades! Completaste tu meta</p>
          </div>
        )}
      </div>
    </div>
  );
}
