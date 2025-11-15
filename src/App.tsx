import { useState, useEffect } from 'react';
import { useAuth } from './hooks/useAuth';
import { useProfile } from './hooks/useProfile';
import { LoginForm } from './components/Auth/LoginForm';
import { MainLayout } from './components/Layout/MainLayout';
import { Dashboard } from './components/Dashboard/Dashboard';
import { PremiumProgram } from './components/Premium/PremiumProgram';
import { ProgressReport } from './components/Premium/ProgressReport';
import { IMCCalculator } from './components/Calculator/IMCCalculator';
import { RoutinesList } from './components/Routines/RoutinesList';
import { RecipeGenerator } from './components/Nutrition/RecipeGenerator';
import { WaterTracker } from './components/Water/WaterTracker';
import { clearToken } from './lib/api';
import { SymptomsDiary } from './components/Symptoms/SymptomsDiary';

function App() {
  const { user, loading: authLoading } = useAuth();
  const { profile, loading: profileLoading, updateProfile } = useProfile(user);
  const [currentSection, setCurrentSection] = useState('dashboard');
  type Metrics = { imc: number; category: string; tmb: number; dailyCalories: number } | null;
  const [metrics, setMetrics] = useState<Metrics>(null);
  const [injuryZone, setInjuryZone] = useState('');
  // Debug opcional: comentar si ya funciona todo
  // console.log('[App] render start', { user, authLoading, profileLoading, injuryZone, currentSection });

  // No-op: ya no usamos Supabase tokens

  useEffect(() => {
    if (profile?.zona_lesion) {
      setInjuryZone(profile.zona_lesion);
    }
  }, [profile]);

  const handleUpdateInjuryZone = async (zone: string) => {
    setInjuryZone(zone);
    await updateProfile({ zona_lesion: zone } as unknown as import('./lib/api').ProfileUpdate);
  };

  const handleLogout = () => {
    clearToken();
    setMetrics(null);
    setInjuryZone('');
  };

  const handleCalculate = (data: NonNullable<Metrics>) => {
    setMetrics(data);
  };

  if (authLoading || profileLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <p className="text-gray-600">Cargando...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginForm onSuccess={() => {}} />;
  }

  // Nombre a mostrar: nombre y apellido del perfil si existen; si no, email del usuario
  const displayName = (() => {
    const fromProfile = [profile?.nombre, profile?.apellido].filter(Boolean).join(' ').trim();
    if (fromProfile) return fromProfile;
  // Si el backend ya envía nombre en el token / me
  // Extend AppUser type localmente para incluir nombre opcional sin usar any
  type WithNombre = typeof user & { nombre?: string };
  const u = user as WithNombre;
  if (u?.nombre) return u.nombre;
    return 'Recuperador';
  })();

  const renderSection = () => {
    switch (currentSection) {
      case 'dashboard':
        return (
          <div className="space-y-6">
            <Dashboard
              userName={displayName}
              injuryZone={injuryZone}
              metrics={metrics ?? undefined}
            />
            <PremiumProgram injuryZone={injuryZone} userPlan={user?.plan} />
            {user?.plan === 'premium' && <ProgressReport />}
          </div>
        );
      case 'calculator':
        return (
          <div className="space-y-6">
            <IMCCalculator
              initialData={profile ? {
                peso_kg: profile.peso_kg,
                altura_cm: profile.altura_cm,
                edad: profile.edad,
                sexo: profile.sexo,
              } : undefined}
              onCalculate={handleCalculate}
            />

            <div className="bg-white rounded-xl shadow-lg p-6">
              <h3 className="text-xl font-bold text-gray-900 mb-4">Zona de Lesión</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {['rodilla', 'espalda', 'hombro'].map((zone) => (
                  <button
                    key={zone}
                    onClick={() => handleUpdateInjuryZone(zone)}
                    className={`p-4 rounded-lg font-semibold transition-all ${
                      injuryZone === zone
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-100 text-gray-900 hover:bg-gray-200'
                    }`}
                  >
                    {zone.charAt(0).toUpperCase() + zone.slice(1)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        );
      case 'routines':
        return <RoutinesList injuryZone={injuryZone} />;
      case 'nutrition':
        return (
          <div className="space-y-6">
            <RecipeGenerator
              calorieGoal={metrics?.dailyCalories || 2000}
              injuryZone={injuryZone}
            />
          </div>
        );
      case 'water':
        return <WaterTracker />;
      case 'symptoms':
        return <SymptomsDiary />;
      default:
        return null;
    }
  };

  return (
    <MainLayout
      userName={displayName}
      userPlan={user?.plan}
      currentSection={currentSection}
      onSectionChange={setCurrentSection}
      onLogout={handleLogout}
    >
      {renderSection()}
      {/* Debug overlay removido */}
    </MainLayout>
  );
}

export default App;
