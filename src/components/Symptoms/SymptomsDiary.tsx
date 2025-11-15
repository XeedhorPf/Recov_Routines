import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { ClipboardList, Loader } from 'lucide-react';

export function SymptomsDiary() {
  const [dolor, setDolor] = useState(3);
  const [rigidez, setRigidez] = useState(2);
  const [fatiga, setFatiga] = useState(2);
  const [notas, setNotas] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [suggestion, setSuggestion] = useState<{ level: 'ligera' | 'normal'; reason?: string } | null>(null);
  const [history, setHistory] = useState<Array<{ fecha: string; dolor: number; rigidez: number; fatiga: number; intensidad_sugerida?: string }>>([]);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const today = await api.getTodaySymptoms();
        if (today?.entry) {
          setDolor(today.entry.dolor ?? 0);
          setRigidez(today.entry.rigidez ?? 0);
          setFatiga(today.entry.fatiga ?? 0);
          setNotas(today.entry.notas ?? '');
        }
        if (today?.suggestion) setSuggestion(today.suggestion);
        const hist = await api.getSymptomsHistory(7);
        setHistory(hist || []);
      } catch {
        // noop
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const onSave = async () => {
    setSaving(true);
    setMessage('');
    try {
      const res = await api.saveTodaySymptoms({ dolor, rigidez, fatiga, notas });
      if (res?.suggestion) setSuggestion(res.suggestion);
      setMessage('Registro guardado');
      const hist = await api.getSymptomsHistory(7);
      setHistory(hist || []);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Error al guardar');
    } finally {
      setSaving(false);
    }
  };

  const colorByLevel = (lvl?: string) => lvl === 'ligera' ? 'bg-amber-100 text-amber-800 border-amber-200' : 'bg-green-100 text-green-800 border-green-200';

  if (loading) {
    return (
      <div className="card flex items-center gap-3">
        <Loader className="animate-spin" size={18} />
        <span>Cargando diario de síntomas...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 mb-2">
        <div className="p-2.5 rounded-xl bg-gradient-to-br from-brand-600 to-brand-700 text-white shadow-md">
          <ClipboardList size={22} />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Diario de Síntomas</h2>
          <p className="text-sm text-slate-600">Registra dolor, rigidez y fatiga para ajustar tu rutina</p>
        </div>
      </div>

      {suggestion && (
        <div className={`rounded-lg border p-4 ${colorByLevel(suggestion.level)} `}>
          <p className="text-sm font-semibold">Intensidad sugerida para mañana: {suggestion.level === 'ligera' ? 'Ligera' : 'Normal'}</p>
          {suggestion.reason && <p className="text-xs mt-1 opacity-90">Motivo: {suggestion.reason}</p>}
        </div>
      )}

      <div className="card space-y-5">
        <div>
          <label className="block text-sm font-medium mb-1">Nivel de dolor (0-10)</label>
          <input type="range" min={0} max={10} value={dolor} onChange={(e)=>setDolor(parseInt(e.target.value))} className="w-full" />
          <div className="text-sm text-slate-600 mt-1">{dolor}</div>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Rigidez (0-10)</label>
          <input type="range" min={0} max={10} value={rigidez} onChange={(e)=>setRigidez(parseInt(e.target.value))} className="w-full" />
          <div className="text-sm text-slate-600 mt-1">{rigidez}</div>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Fatiga (0-10)</label>
          <input type="range" min={0} max={10} value={fatiga} onChange={(e)=>setFatiga(parseInt(e.target.value))} className="w-full" />
          <div className="text-sm text-slate-600 mt-1">{fatiga}</div>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Notas (opcional)</label>
          <textarea value={notas} onChange={(e)=>setNotas(e.target.value)} rows={3} className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2" placeholder="Sensaciones, zonas con molestia, etc." />
        </div>
        <button disabled={saving} onClick={onSave} className="btn-primary">
          {saving ? 'Guardando...' : 'Guardar registro de hoy'}
        </button>
        {message && <div className="text-sm text-slate-600">{message}</div>}
      </div>

      {history && history.length > 0 && (
        <div className="card">
          <h3 className="font-semibold mb-3">Últimos 7 días</h3>
          <div className="grid gap-2 text-sm">
            {history.map((h, idx) => (
              <div key={idx} className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 py-2">
                <div className="text-slate-600">{new Date(h.fecha).toLocaleDateString()}</div>
                <div className="flex items-center gap-3 text-slate-700">
                  <span>Dolor: {h.dolor}</span>
                  <span>Rigidez: {h.rigidez}</span>
                  <span>Fatiga: {h.fatiga}</span>
                  {h.intensidad_sugerida && (
                    <span className={`px-2 py-0.5 rounded-md border ${colorByLevel(h.intensidad_sugerida)}`}>{h.intensidad_sugerida}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
