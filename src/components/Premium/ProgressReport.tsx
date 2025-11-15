import { useEffect, useRef, useState, useCallback } from 'react';
import { api } from '../../lib/api';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { BarChart3, Download } from 'lucide-react';

type ReportPoint = { date: string; dolorMax: number | null; dolorAvg: number | null; completadas: number };
type ReportResponse = { range: { from: string; to: string }; data: ReportPoint[]; program?: { nivel_dificultad: number; semana_actual: number; semanas_total: number } | null };

export function ProgressReport() {
  const [days, setDays] = useState(30);
  const [report, setReport] = useState<ReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const captureRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const r = await api.getReportSummary(days);
      setReport(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error');
    } finally { setLoading(false); }
  }, [days]);

  useEffect(() => { load(); }, [load]);

  const downloadPNG = async () => {
    if (!captureRef.current) return;
    const canvas = await html2canvas(captureRef.current, { backgroundColor: '#ffffff', scale: 2 });
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `reporte-recuperacion-${new Date().toISOString().slice(0,10)}.png`;
    a.click();
  };

  const downloadPDF = async () => {
    if (!captureRef.current) return;
    const canvas = await html2canvas(captureRef.current, { backgroundColor: '#ffffff', scale: 2 });
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF('p', 'mm', 'a4');
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const imgWidth = pageWidth - 20; // margins
    const imgHeight = canvas.height * (imgWidth / canvas.width);
    pdf.text('Reporte de Recuperación', 10, 12);
    pdf.addImage(imgData, 'PNG', 10, 18, imgWidth, Math.min(imgHeight, pageHeight - 28));
    pdf.save(`reporte-recuperacion-${new Date().toISOString().slice(0,10)}.pdf`);
  };

  if (loading) return <div className="card">Cargando reporte...</div>;
  if (error) return <div className="card text-red-600">{error}</div>;
  if (!report) return null;

  const hasPain = report.data.some(d => d.dolorAvg != null || d.dolorMax != null);
  const hasProgress = report.data.some(d => d.completadas > 0);
  const maxDolor = Math.max(10, ...report.data.map(d => (d.dolorMax ?? 0)), ...(hasPain ? [] : [10]));
  const maxComp = Math.max(1, ...report.data.map(d => d.completadas), ...(hasProgress ? [] : [1]));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BarChart3 />
          <h2 className="text-xl font-bold">Reporte de Recuperación</h2>
          <span className="text-sm text-slate-600">{report.range.from} → {report.range.to}</span>
        </div>
        <div className="flex items-center gap-2">
          <select className="border rounded px-2 py-1" value={days} onChange={(e)=>setDays(parseInt(e.target.value)||30)}>
            <option value={7}>7 días</option>
            <option value={14}>14 días</option>
            <option value={30}>30 días</option>
            <option value={60}>60 días</option>
            <option value={90}>90 días</option>
          </select>
          <button onClick={downloadPNG} className="btn-secondary flex items-center gap-1"><Download size={16}/>PNG</button>
          <button onClick={downloadPDF} className="btn-primary flex items-center gap-1"><Download size={16}/>PDF</button>
        </div>
      </div>

      <div ref={captureRef} className="space-y-6 bg-white border rounded-xl p-4">
        {report.program && (
          <div className="text-sm text-slate-700">Nivel actual del programa: <b>{report.program.nivel_dificultad}</b> • Semana {report.program.semana_actual}/{report.program.semanas_total}</div>
        )}

        {/* Chart 1: Dolor promedio y máximo (líneas simples SVG) */}
        <div>
          <h3 className="font-semibold mb-2">Dolor diario (promedio y máximo)</h3>
          {hasPain ? (
            <SimpleLineChart data={report.data} yMax={maxDolor} />
          ) : (
            <EmptyChartHint text="Sin registros de síntomas en el rango seleccionado" />
          )}
        </div>

        {/* Chart 2: Rutinas completadas (barras simples SVG) */}
        <div>
          <h3 className="font-semibold mb-2">Rutinas completadas por día</h3>
          {hasProgress ? (
            <SimpleBarChart data={report.data} yMax={Math.max(1, maxComp)} />
          ) : (
            <EmptyChartHint text="Aún no se han marcado rutinas completadas en el rango" />
          )}
        </div>
      </div>
    </div>
  );
}

function SimpleLineChart({ data, yMax }: { data: ReportPoint[]; yMax: number }) {
  const width = 900, height = 220, padding = 40;
  const xs = (i: number) => padding + (i * (width - 2*padding)) / Math.max(1, data.length - 1);
  const ys = (v: number) => height - padding - (v * (height - 2*padding)) / yMax;
  const pathFor = (values: (number|null)[]) => {
    const pts = values.map((v, i) => v==null ? null : `${i===0?'M':'L'} ${xs(i)} ${ys(v)}`);
    return pts.filter(Boolean).join(' ');
  };
  const avg = data.map(d=>d.dolorAvg);
  const max = data.map(d=>d.dolorMax);
  return (
    <svg width={width} height={height} className="w-full max-w-full">
      {/* axes */}
      <line x1={padding} y1={height-padding} x2={width-padding} y2={height-padding} stroke="#94a3b8" />
      <line x1={padding} y1={padding} x2={padding} y2={height-padding} stroke="#94a3b8" />
      {/* lines */}
  <path d={pathFor(avg)} stroke="#2563eb" strokeWidth={2} fill="none" />
  <path d={pathFor(max)} stroke="#ef4444" strokeWidth={2} fill="none" />
      {/* legend */}
      <g>
        <circle cx={padding+10} cy={padding-15} r={4} fill="#2563eb" />
        <text x={padding+20} y={padding-11} fontSize="12" fill="#334155">Promedio</text>
        <circle cx={padding+90} cy={padding-15} r={4} fill="#ef4444" />
        <text x={padding+100} y={padding-11} fontSize="12" fill="#334155">Máximo</text>
      </g>
    </svg>
  );
}

function SimpleBarChart({ data, yMax }: { data: ReportPoint[]; yMax: number }) {
  const width = 900, height = 220, padding = 40;
  const barW = Math.max(2, (width - 2*padding) / Math.max(1, data.length) - 1);
  const xs = (i: number) => padding + (i * (width - 2*padding)) / Math.max(1, data.length);
  const ys = (v: number) => height - padding - (v * (height - 2*padding)) / yMax;
  return (
    <svg width={width} height={height} className="w-full max-w-full">
      <line x1={padding} y1={height-padding} x2={width-padding} y2={height-padding} stroke="#94a3b8" />
      <line x1={padding} y1={padding} x2={padding} y2={height-padding} stroke="#94a3b8" />
      {data.map((d, i) => (
        <rect key={i} x={xs(i)} y={ys(d.completadas)} width={barW} height={height-padding - ys(d.completadas)} fill="#10b981" />
      ))}
    </svg>
  );
}

function EmptyChartHint({ text }: { text: string }) {
  return (
    <div className="w-full h-48 flex items-center justify-center border border-dashed border-slate-300 rounded-lg bg-slate-50 text-slate-500 text-sm">
      {text}. Registra síntomas y marca tus rutinas para ver tu progreso.
    </div>
  );
}
