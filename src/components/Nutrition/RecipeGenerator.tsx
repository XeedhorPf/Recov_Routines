import { useState } from 'react';
import { Utensils, Loader } from 'lucide-react';

interface Recipe {
  name: string;
  ingredients: string[];
  preparation: string;
  calories: number;
  benefits: string;
}

interface RecipeGeneratorProps {
  calorieGoal: number;
  injuryZone: string;
}

export function RecipeGenerator({ calorieGoal, injuryZone }: RecipeGeneratorProps) {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState<number | null>(null);

  const handleGenerateRecipes = async () => {
    if (!calorieGoal) {
      setError('Calcula tus métricas primero');
      return;
    }

    setLoading(true);
    setError('');
    setRecipes([]);

    try {
      const { recipes } = await (await import('../../lib/api')).api.generateRecipes(
        Math.round(calorieGoal * 0.8),
        injuryZone
      );
      setRecipes(recipes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-lg p-6 space-y-6">
      <div className="flex items-center gap-3 mb-6">
        <Utensils className="text-orange-600" size={28} />
        <h2 className="text-2xl font-bold text-gray-900">Generador de Recetas IA</h2>
      </div>

      <button
        onClick={handleGenerateRecipes}
        disabled={loading || !calorieGoal}
        className="w-full bg-orange-600 hover:bg-orange-700 disabled:bg-gray-400 text-white font-semibold py-3 rounded-lg transition-colors flex items-center justify-center gap-2"
      >
        {loading && <Loader className="animate-spin" size={20} />}
        {loading ? 'Generando recetas...' : 'Generar Recetas Personalizadas'}
      </button>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      {recipes.length > 0 && (
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            Recetas generadas por IA para tu recuperación ({calorieGoal} kcal):
          </p>

          {recipes.map((recipe, idx) => (
            <div key={idx} className="border border-gray-200 rounded-lg overflow-hidden">
              <button
                onClick={() => setExpanded(expanded === idx ? null : idx)}
                className="w-full p-4 flex items-center justify-between hover:bg-gray-50 transition-colors"
              >
                <div className="text-left">
                  <h3 className="font-semibold text-gray-900">{recipe.name}</h3>
                  <p className="text-sm text-gray-500">{recipe.calories} kcal</p>
                </div>
                <span className="text-gray-400">{expanded === idx ? '▼' : '▶'}</span>
              </button>

              {expanded === idx && (
                <div className="bg-gray-50 px-4 py-4 border-t border-gray-200 space-y-3">
                  <div>
                    <h4 className="font-semibold text-gray-900 mb-2">Ingredientes:</h4>
                    <ul className="list-disc list-inside space-y-1 text-sm text-gray-700">
                      {(recipe.ingredients || []).map((ingredient: string, i: number) => (
                        <li key={i}>{ingredient}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h4 className="font-semibold text-gray-900 mb-2">Preparación:</h4>
                    <p className="text-sm text-gray-700 whitespace-pre-wrap">
                      {recipe.preparation}
                    </p>
                  </div>

                  <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                    <p className="text-sm font-medium text-green-900">Beneficios:</p>
                    <p className="text-sm text-green-800 mt-1">{recipe.benefits}</p>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
