import { Activity, Heart, Zap, Flame, Droplet, Users } from 'lucide-react';

interface DashboardProps {
  userName: string;
  injuryZone: string;
  metrics?: {
    imc?: number;
    tmb?: number;
    dailyCalories?: number;
  };
}

export function Dashboard({ userName, injuryZone, metrics }: DashboardProps) {
  return (
    <div className="space-y-8">
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-600 p-6 text-white shadow-lg">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(circle_at_30%_20%,white,transparent_60%)]" />
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-2">
          Hola, <span className="bg-white/20 px-2 py-1 rounded-md">{userName || 'Recuperador'}</span>
        </h1>
        <p className="text-white/90 max-w-xl">
          Seguimiento inteligente de tu recuperación: métricas, rutinas y nutrición personalizada en un solo lugar.
        </p>
        {injuryZone && (
          <div className="mt-4 inline-flex items-center gap-2 bg-white/15 backdrop-blur px-3 py-1.5 rounded-full text-sm">
            <Activity size={16} /> Zona seleccionada: <span className="font-semibold">{injuryZone.charAt(0).toUpperCase() + injuryZone.slice(1)}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl border border-blue-200 shadow-sm p-5 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-blue-50 to-blue-100 opacity-70" />
          <div className="relative flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-blue-700 tracking-wide uppercase">Zona de Lesión</h3>
            <Activity size={24} className="text-blue-600" />
          </div>
          <p className="relative text-2xl font-bold text-gray-900">
            {injuryZone ? injuryZone.charAt(0).toUpperCase() + injuryZone.slice(1) : 'No seleccionada'}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-green-200 shadow-sm p-5 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-green-50 to-green-100 opacity-70" />
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-green-700 tracking-wide uppercase">IMC</h3>
            <Heart size={24} className="text-green-600" />
          </div>
          <p className="text-2xl font-bold text-gray-900">
            {metrics?.imc ? metrics.imc.toFixed(1) : '—'}
          </p>
          <p className="text-xs text-gray-600 mt-1">Índice de Masa Corporal</p>
        </div>

        <div className="bg-white rounded-xl border border-orange-200 shadow-sm p-5 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-orange-50 to-orange-100 opacity-70" />
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-orange-700 tracking-wide uppercase">Calorías Diarias</h3>
            <Zap size={24} className="text-orange-600" />
          </div>
          <p className="text-2xl font-bold text-gray-900">
            {metrics?.dailyCalories ? Math.round(metrics.dailyCalories) : '—'} kcal
          </p>
          <p className="text-xs text-gray-600 mt-1">Estimación para mantenimiento/recuperación</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-md border border-gray-200 p-8">
        <h2 className="text-2xl font-bold text-gray-900 mb-4">¿Cómo funciona Recov-Routines?</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-3">
            <div className="bg-blue-100 rounded-full w-12 h-12 flex items-center justify-center font-bold text-blue-600">
              1
            </div>
            <h3 className="font-semibold text-gray-900">Calcula tus Métricas</h3>
            <p className="text-gray-600">
              Ingresa tu peso, altura y edad para obtener tu IMC y necesidades calóricas diarias.
            </p>
          </div>

          <div className="space-y-3">
            <div className="bg-green-100 rounded-full w-12 h-12 flex items-center justify-center font-bold text-green-600">
              2
            </div>
            <h3 className="font-semibold text-gray-900">Sigue tus Rutinas</h3>
            <p className="text-gray-600">
              Realiza ejercicios de baja intensidad específicos para tu zona de lesión día a día.
            </p>
          </div>

          <div className="space-y-3">
            <div className="bg-orange-100 rounded-full w-12 h-12 flex items-center justify-center font-bold text-orange-600">
              3
            </div>
            <h3 className="font-semibold text-gray-900">Nutrición Personalizada</h3>
            <p className="text-gray-600">
              Recibe recetas generadas por IA que apoyan tu recuperación con proteína y nutrientes.
            </p>
          </div>
        </div>
      </div>

      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-2xl shadow-md p-8 border border-blue-200">
        <h2 className="text-2xl font-bold text-gray-900 mb-4">Consejos de Seguridad</h2>
        <ul className="space-y-3 text-gray-700">
          <li className="flex gap-3">
            <span className="font-bold text-blue-600">•</span>
            <span>Siempre escucha a tu cuerpo. Si sientes dolor agudo, detente inmediatamente.</span>
          </li>
          <li className="flex gap-3">
            <span className="font-bold text-blue-600">•</span>
            <span>Las rutinas comienzan con baja intensidad. Aumenta gradualmente según tu progreso.</span>
          </li>
          <li className="flex gap-3">
            <span className="font-bold text-blue-600">•</span>
            <span>Mantente hidratado durante todo el día y especialmente durante los ejercicios.</span>
          </li>
          <li className="flex gap-3">
            <span className="font-bold text-blue-600">•</span>
            <span>Consulta con tu fisioterapeuta antes de comenzar cualquier programa.</span>
          </li>
        </ul>
      </div>
    </div>
  );
}
