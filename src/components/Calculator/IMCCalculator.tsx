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
    <div className="bg-white rounded-xl shadow-lg p-6 space-y-6">
      <div className="flex items-center gap-3 mb-6">
        <Zap className="text-blue-600" size={28} />
        <h2 className="text-2xl font-bold text-gray-900">Calculadora de Métricas</h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Peso (kg)
          </label>
          <input
            type="number"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            placeholder="70"
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Altura (cm)
          </label>
          <input
            type="number"
            value={height}
            onChange={(e) => setHeight(e.target.value)}
            placeholder="175"
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Edad (años)
          </label>
          <input
            type="number"
            value={age}
            onChange={(e) => setAge(e.target.value)}
            placeholder="30"
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Sexo
          </label>
          <select
            value={sex}
            onChange={(e) => setSex(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
          >
            <option value="male">Masculino</option>
            <option value="female">Femenino</option>
          </select>
        </div>
      </div>

      <button
        onClick={handleCalculate}
        disabled={loading}
        className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white font-semibold py-3 rounded-lg transition-colors"
      >
        {loading ? 'Calculando...' : 'Calcular'}
      </button>

      {results && (
        <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-lg p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-white rounded-lg p-4 shadow-sm">
              <p className="text-sm text-gray-600 mb-1">IMC</p>
              <p className="text-3xl font-bold text-blue-600">{results.imc}</p>
              <p className="text-xs text-gray-500 mt-1">{results.category}</p>
            </div>

            <div className="bg-white rounded-lg p-4 shadow-sm">
              <p className="text-sm text-gray-600 mb-1">TMB (kcal/día)</p>
              <p className="text-3xl font-bold text-green-600">{results.tmb}</p>
            </div>

            <div className="col-span-2 bg-white rounded-lg p-4 shadow-sm">
              <p className="text-sm text-gray-600 mb-1">Calorías Diarias Recomendadas</p>
              <p className="text-3xl font-bold text-orange-600">{results.dailyCalories} kcal</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
