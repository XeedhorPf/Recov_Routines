import { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import { Activity, CheckCircle2 } from 'lucide-react';

interface ExerciseItem { name: string; sets?: number; reps?: number | string; description?: string }
interface Routine {
  id: string;
  name: string;
  description: string;
  injury_zone: string;
  duration_minutes: number;
  exercises: ExerciseItem[]; // siempre normalizado a array
  safety_notes: string;
  day_number: number;
}

interface RoutinesListProps {
  injuryZone: string;
}

export function RoutinesList({ injuryZone }: RoutinesListProps) {
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [completedRoutines, setCompletedRoutines] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    const loadData = async () => {
      if (!injuryZone) {
        setLoading(false);
        return;
      }

      const routinesData = await api.getRoutines(injuryZone);
      interface RawRoutine { id_rutina: string; nombre: string; descripcion: string; zona_lesion: string; duracion_minutos: number; ejercicios: ExerciseItem[]; notas_seguridad: string; numero_dia: number }
  const mapped = (routinesData || []).map((r: RawRoutine) => {
        // Normalizar ejercicios: puede venir como JSON string, objeto, array o null
        let ejerciciosCrudos: unknown = r.ejercicios;
        if (typeof ejerciciosCrudos === 'string') {
          try {
            ejerciciosCrudos = JSON.parse(ejerciciosCrudos);
          } catch {
            ejerciciosCrudos = [];
          }
        }
        if (ejerciciosCrudos && typeof ejerciciosCrudos === 'object' && !Array.isArray(ejerciciosCrudos)) {
          // Si llegó un objeto único, envolver en array
            ejerciciosCrudos = [ejerciciosCrudos];
        }
        const ejerciciosArray: ExerciseItem[] = Array.isArray(ejerciciosCrudos)
          ? ejerciciosCrudos.filter(e => e && typeof e === 'object') as ExerciseItem[]
          : [];
        return {
          id: String(r.id_rutina),
          name: r.nombre,
          description: r.descripcion,
          injury_zone: r.zona_lesion,
          duration_minutes: r.duracion_minutos,
          exercises: ejerciciosArray,
          safety_notes: r.notas_seguridad,
          day_number: r.numero_dia,
        };
      });
      setRoutines(mapped);
  const progress = await api.getTodayRoutineProgress();
  setCompletedRoutines((progress || []).map(String));

      setLoading(false);
    };

    loadData();
  }, [injuryZone]);

  const handleCompleteRoutine = async (routineId: string) => {
    try {
      await api.markRoutine(routineId);
      setCompletedRoutines([...completedRoutines, routineId]);
    } catch (e) {
      console.error(e);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-lg p-6">
        <p className="text-gray-600">Cargando rutinas...</p>
      </div>
    );
  }

  if (!injuryZone) {
    return (
      <div className="bg-white rounded-xl shadow-lg p-6">
        <p className="text-gray-600">Selecciona una zona de lesión para ver las rutinas</p>
      </div>
    );
  }

  if (routines.length === 0) {
    return (
      <div className="bg-white rounded-xl shadow-lg p-6">
        <p className="text-gray-600">No hay rutinas disponibles para esta zona</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 mb-6">
        <Activity className="text-green-600" size={28} />
        <h2 className="text-2xl font-bold text-gray-900">Rutinas de Rehabilitación</h2>
      </div>

      {routines.map((routine) => {
        const isCompleted = completedRoutines.includes(routine.id);

        return (
          <div
            key={routine.id}
            className="bg-white rounded-xl shadow-md overflow-hidden hover:shadow-lg transition-shadow"
          >
            <button
              onClick={() => setExpandedId(expandedId === routine.id ? null : routine.id)}
              className="w-full p-6 flex items-center justify-between hover:bg-gray-50 transition-colors"
            >
              <div className="flex items-center gap-4 text-left flex-1">
                <div
                  className={`flex-shrink-0 w-12 h-12 rounded-lg flex items-center justify-center ${
                    isCompleted
                      ? 'bg-green-100'
                      : 'bg-blue-100'
                  }`}
                >
                  {isCompleted ? (
                    <CheckCircle2 className="text-green-600" size={24} />
                  ) : (
                    <Activity className="text-blue-600" size={24} />
                  )}
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900">{routine.name}</h3>
                  <p className="text-sm text-gray-500">{routine.duration_minutes} minutos</p>
                </div>
              </div>
              <span className="text-gray-400 ml-2">
                {expandedId === routine.id ? '▼' : '▶'}
              </span>
            </button>

            {expandedId === routine.id && (
              <div className="bg-gray-50 px-6 py-4 border-t border-gray-200 space-y-4">
                <p className="text-gray-700">{routine.description}</p>

                <div>
                  <h4 className="font-semibold text-gray-900 mb-3">Ejercicios:</h4>
                  <div className="space-y-3">
                    {Array.isArray(routine.exercises) && routine.exercises.length > 0 ? (
                      routine.exercises.map((exercise: ExerciseItem, idx: number) => (
                        <div key={idx} className="bg-white rounded-lg p-3 border border-gray-200">
                          <p className="font-medium text-gray-900">{exercise.name}</p>
                          {exercise.description && (
                            <p className="text-sm text-gray-600 mt-1">{exercise.description}</p>
                          )}
                          <p className="text-xs text-gray-500 mt-2">
                            {exercise.sets ?? '-'} series x {exercise.reps ?? '-'}
                          </p>
                        </div>
                      ))
                    ) : (
                      <div className="text-sm text-gray-500">Sin ejercicios definidos</div>
                    )}
                  </div>
                </div>

                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                  <p className="text-sm font-medium text-yellow-900">Precauciones:</p>
                  <p className="text-sm text-yellow-800 mt-1">{routine.safety_notes}</p>
                </div>

                {!isCompleted && (
                  <button
                    onClick={() => handleCompleteRoutine(routine.id)}
                    className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold py-2 rounded-lg transition-colors"
                  >
                    Marcar como Completada
                  </button>
                )}

                {isCompleted && (
                  <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-center">
                    <p className="text-green-700 font-medium">Completada hoy</p>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
