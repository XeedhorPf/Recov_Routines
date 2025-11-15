import { useState } from 'react';
import { calculateIMC, calculateTMB, getIMCCategory, calculateDailyCalories } from '../../lib/calculations';
import { api } from '../../lib/api';
import { Zap } from 'lucide-react';

interface InitialData {
  peso_kg: number | null;
  altura_cm: number | null;
  edad: number | null;
  sexo: string;
}
interface MetricsResult { imc: number; category: string; tmb: number; dailyCalories: number }
interface IMCCalculatorProps {
  initialData?: InitialData;
  onCalculate?: (data: MetricsResult) => void;
}

export function IMCCalculator({ initialData, onCalculate }: IMCCalculatorProps) {
  const [weight, setWeight] = useState(initialData?.peso_kg?.toString() || '');
  const [height, setHeight] = useState(initialData?.altura_cm?.toString() || '');
  const [age, setAge] = useState(initialData?.edad?.toString() || '');
  const [sex, setSex] = useState(initialData?.sexo || 'male');
  const [results, setResults] = useState<MetricsResult | null>(null);
  const [loading, setLoading] = useState(false);

  const handleCalculate = async () => {
    if (!weight || !height || !age) {
      alert('Por favor completa todos los campos');
      return;
    }

    const w = parseFloat(weight);
    const h = parseFloat(height);
    const a = parseInt(age);

    const imc = calculateIMC(w, h);
    const tmb = calculateTMB(w, h, a, sex as 'male' | 'female');
    const dailyCalories = calculateDailyCalories(tmb);

    setResults({
      imc,
      category: getIMCCategory(imc),
      tmb,
      dailyCalories,
    });

    setLoading(true);

    try {
      await api.addMetric({
        peso_kg: w,
        altura_cm: h,
        edad: a,
        sexo: sex as 'male' | 'female',
        tmb,
        calorias_diarias: dailyCalories,
      });
      onCalculate?.({ imc, category: getIMCCategory(imc), tmb, dailyCalories });
    } catch (err) {
      console.error('Error guardando métricas:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card space-y-6">
      <div className="flex items-center gap-3 mb-2">
        <div className="p-2.5 rounded-xl bg-gradient-to-br from-brand-600 to-brand-700 text-white shadow-md">
          <Zap size={20} />
        </div>
        <h2 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">Calculadora de Métricas</h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div>
          <label className="block text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-300 mb-2 uppercase">
            Peso (kg)
          </label>
          <input
            type="number"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            placeholder="70"
            className="input-text"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-300 mb-2 uppercase">
            Altura (cm)
          </label>
          <input
            type="number"
            value={height}
            onChange={(e) => setHeight(e.target.value)}
            placeholder="175"
            className="input-text"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-300 mb-2 uppercase">
            Edad (años)
          </label>
          <input
            type="number"
            value={age}
            onChange={(e) => setAge(e.target.value)}
            placeholder="30"
            className="input-text"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-300 mb-2 uppercase">
            Sexo
          </label>
          <select
            value={sex}
            onChange={(e) => setSex(e.target.value)}
            className="input-text"
          >
            <option value="male">Masculino</option>
            <option value="female">Femenino</option>
          </select>
        </div>
      </div>

      <button
        onClick={handleCalculate}
        disabled={loading}
        className="btn-primary w-full py-3"
      >
        {loading ? 'Calculando...' : 'Calcular'}
      </button>

      {results && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-gradient-to-br from-brand-50 to-indigo-50 dark:from-slate-900 dark:to-slate-800 p-5 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/50 p-4 shadow-sm">
              <p className="text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-400 mb-1 uppercase">IMC</p>
              <p className="text-3xl font-bold text-brand-600 dark:text-brand-400">{results.imc}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{results.category}</p>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/50 p-4 shadow-sm">
              <p className="text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-400 mb-1 uppercase">TMB (kcal/día)</p>
              <p className="text-3xl font-bold text-green-600 dark:text-green-400">{results.tmb}</p>
            </div>
            <div className="col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/50 p-4 shadow-sm">
              <p className="text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-400 mb-1 uppercase">Calorías Diarias Recomendadas</p>
              <p className="text-3xl font-bold text-orange-600 dark:text-orange-400">{results.dailyCalories} kcal</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
