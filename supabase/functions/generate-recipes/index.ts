// Referencia del runtime Edge (Deno) vía JSR; aporta tipos en despliegue.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

// Declaración mínima para evitar error de tipos si el analizador no reconoce el global.
// (En el runtime real de Supabase Edge, Deno ya existe.)
declare const Deno: {
  serve: (handler: (req: Request) => Promise<Response>) => void;
  env: { get: (name: string) => string | undefined };
};

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

// Handler usando Deno.serve (Edge Runtime de Supabase)
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Use POST" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const { calorieGoal, injuryZone, dietType } = await req.json();

    const geminiApiKey = Deno.env.get("GEMINI_API_KEY");
    if (!geminiApiKey) {
      throw new Error("GEMINI_API_KEY not configured");
    }

    const prompt = `Genera 3 ideas de recetas saludables y deliciosas para una persona en rehabilitación post-lesión.\n\nDetalles:\n- Zona de lesión: ${injuryZone}\n- Objetivo calórico: ${calorieGoal} kcal\n- Tipo de dieta: ${dietType || "equilibrada"}\n\nRequisitos:\n- Alto en proteína para recuperación muscular\n- Bajo en inflamatorios\n- Fáciles de preparar\n- Formato: JSON array con objetos que contengan {name, ingredients, preparation, calories, benefits}\n\nResponde SOLO con el JSON válido, sin explicaciones adicionales.`;

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": geminiApiKey,
        },
        body: JSON.stringify({
          contents: [
            { parts: [{ text: prompt }] }
          ],
          generationConfig: { temperature: 0.7, maxOutputTokens: 2000 },
        }),
      }
    );

    if (!response.ok) {
      let msg = response.statusText;
      try {
        const err = await response.json();
        msg = err.error?.message || msg;
      } catch (parseErr) {
        // Ignoramos error de parseo de cuerpo; usamos statusText
        console.warn('No se pudo parsear error de Gemini:', parseErr);
      }
      throw new Error(`Gemini API error: ${msg}`);
    }

    const data = await response.json();
    const content: string = data?.candidates?.[0]?.content?.parts?.[0]?.text || "[]";
    let recipes: unknown = [];
    try {
      recipes = JSON.parse(content);
    } catch {
      recipes = [
        { name: "Error en generación", ingredients: [], preparation: "Intenta de nuevo", calories: 0, benefits: "No pudimos generar recetas" },
      ];
    }

    return new Response(JSON.stringify({ recipes }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
