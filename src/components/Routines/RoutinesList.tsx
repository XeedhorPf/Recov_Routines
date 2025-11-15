import { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import { Activity, CheckCircle2, ChevronDown, ChevronRight } from 'lucide-react';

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
  intensidad_aplicada?: 'ligera' | 'normal';
}

interface RoutinesListProps {
  injuryZone: string;
}

export function RoutinesList({ injuryZone }: RoutinesListProps) {
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [completedRoutines, setCompletedRoutines] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [suggested, setSuggested] = useState<'ligera'|'normal'|null>(null);

  useEffect(() => {
    const loadData = async () => {
      if (!injuryZone) {
        setLoading(false);
        return;
      }
      // Obtener sugerencia primero para aplicar intensidad al cargar rutinas
      let intensity: 'ligera' | 'normal' | undefined = undefined;
      try {
        const s = await api.getTodaySymptoms();
        if (s?.suggestion?.level) {
          setSuggested(s.suggestion.level);
          intensity = s.suggestion.level;
        }
      } catch {
        // si falla, seguimos sin intensidad
      }

      const routinesData = await api.getRoutines(injuryZone, intensity);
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
    <div className="space-y-5">
      {suggested && (
        <div className={`rounded-lg border p-3 ${suggested === 'ligera' ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-green-50 border-green-200 text-green-800'}`}>
          Intensidad sugerida para mañana: <span className="font-semibold">{suggested === 'ligera' ? 'Ligera' : 'Normal'}</span>
        </div>
      )}
      <div className="flex items-center gap-3 mb-4">
        <div className="p-2.5 rounded-xl bg-gradient-to-br from-brand-600 to-brand-700 text-white shadow-lg shadow-brand-600/30">
          <Activity size={22} />
        </div>
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Rutinas de Rehabilitación</h2>
          <p className="text-sm text-slate-600">Progresión diaria personalizada según tu recuperación</p>
        </div>
      </div>

      <div className="grid gap-5">
        {routines.map((routine) => {
          const isCompleted = completedRoutines.includes(routine.id);
          const expanded = expandedId === routine.id;
          return (
            <div
              key={routine.id}
              className={`card card-hover relative overflow-hidden group ${isCompleted ? 'ring-1 ring-green-400/50' : ''}`}
            >
              <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity bg-gradient-to-r from-brand-50/0 via-brand-50/40 to-brand-100/20 pointer-events-none" />
              <button
                onClick={() => setExpandedId(expanded ? null : routine.id)}
                className="w-full flex items-center justify-between"
              >
                <div className="flex items-center gap-4 flex-1 min-w-0 text-left">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center shadow-md transition-colors ${isCompleted ? 'bg-green-100 text-green-600' : 'bg-brand-100 text-brand-700'}`}> 
                    {isCompleted ? <CheckCircle2 size={26} /> : <Activity size={26} />}
                  </div>
                  <div className="space-y-1 min-w-0">
                    <h3 className="font-semibold text-slate-900 truncate">{routine.name}</h3>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="badge">Día {routine.day_number}</span>
                      <span className="px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">{routine.duration_minutes} min</span>
                      <span className="text-slate-500 truncate max-w-[160px]">{routine.injury_zone}</span>
                      {routine.intensidad_aplicada === 'ligera' && (
                        <span className="px-2 py-1 rounded-md bg-amber-100 text-amber-800 font-medium">Modo ligero</span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="ml-4 text-slate-400 group-hover:text-slate-600 transition-colors">
                  {expanded ? <ChevronDown size={22} /> : <ChevronRight size={22} />}
                </div>
              </button>

              <div
                className={`grid transition-[grid-template-rows] duration-300 ease-in-out ${expanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'} mt-4`}
              >
                <div className="overflow-hidden">
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700 space-y-5">
                    <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{routine.description}</p>

                    <div className="space-y-3">
                      <h4 className="font-semibold text-slate-900 dark:text-slate-100 text-sm">Ejercicios</h4>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {Array.isArray(routine.exercises) && routine.exercises.length > 0 ? (
                          routine.exercises.map((exercise: ExerciseItem, idx: number) => (
                            <div key={idx} className="rounded-lg border border-slate-200 dark:border-slate-700 p-3 bg-white/70 dark:bg-slate-900/40 backdrop-blur-sm">
                              <p className="font-medium text-slate-900 dark:text-slate-100 text-sm">{exercise.name}</p>
                              {exercise.description && (
                                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">{exercise.description}</p>
                              )}
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2 tracking-wide uppercase">
                                {exercise.sets ?? '-'} series × {exercise.reps ?? '-'} repeticiones
                              </p>
                            </div>
                          ))
                        ) : (
                          <div className="text-sm text-slate-500 dark:text-slate-400">Sin ejercicios definidos</div>
                        )}
                      </div>
                    </div>

                    <div className="rounded-lg border border-yellow-200 dark:border-yellow-800 bg-yellow-50 dark:bg-yellow-900/30 p-4">
                      <p className="text-xs font-semibold text-yellow-800 dark:text-yellow-200 uppercase tracking-wide">Precauciones</p>
                      <p className="text-sm text-yellow-800 dark:text-yellow-300 mt-1 leading-relaxed">{routine.safety_notes}</p>
                    </div>

                    {!isCompleted && (
                      <button
                        onClick={() => handleCompleteRoutine(routine.id)}
                        className="btn-primary w-full mt-2"
                      >
                        Marcar como completada
                      </button>
                    )}

                    {isCompleted && (
                      <div className="rounded-lg bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800 p-3 text-center">
                        <p className="text-green-700 dark:text-green-300 font-medium text-sm">Completada hoy ✅</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
