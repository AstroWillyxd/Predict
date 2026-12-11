import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { ensureMypesTable, isDatabaseConfigured, type Mype } from "@/lib/db";
import { fetchCuscoWeather, type CuscoWeatherForecast } from "@/lib/weather";

function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return false;
  if (key === "tu_api_key_de_gemini") return false;
  return true;
}

export async function POST(request: Request) {
  if (!isGeminiConfigured()) {
    return NextResponse.json(
      {
        error:
          "GEMINI_API_KEY no está configurada. Agrega tu clave de Gemini en .env.local.",
      },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    let mypeData: Partial<Mype> | null = body.mype ?? null;

    if (!mypeData && body.mypeId && isDatabaseConfigured()) {
      const sql = await ensureMypesTable();
      const rows = await sql`
        SELECT id, nombre, ruc, rubro, distrito, descripcion, created_at
        FROM mypes
        WHERE id = ${Number(body.mypeId)}
        LIMIT 1
      `;
      if (rows.length > 0) {
        mypeData = rows[0] as Mype;
      }
    }

    if (!mypeData?.nombre || !mypeData?.rubro) {
      return NextResponse.json(
        { error: "Debes seleccionar o proporcionar una MYPE válida." },
        { status: 400 }
      );
    }

    const weather: CuscoWeatherForecast =
      body.weather ?? (await fetchCuscoWeather());

    const dailySummary = weather.daily
      .map(
        (d) =>
          `- ${d.date}: ${d.weatherLabel}, lluvia ${d.precipitationSumMm} mm (prob. ${d.precipitationProbabilityMax}%), temp ${d.tempMinC}°C a ${d.tempMaxC}°C`
      )
      .join("\n");

    const prompt = `Eres un asesor experto en gestión de MYPES (micro y pequeñas empresas) en Cusco, Perú.
Analiza el pronóstico oficial de lluvia para Cusco y genera recomendaciones prácticas, concretas y accionables para el negocio descrito.

DATOS DE LA MYPE:
- Nombre: ${mypeData.nombre}
- Rubro: ${mypeData.rubro}
- Distrito en Cusco: ${mypeData.distrito ?? "Cusco"}
- Descripción: ${mypeData.descripcion || "Sin descripción adicional"}

PRONÓSTICO DE LLUVIA EN CUSCO (Open-Meteo):
- Nivel de riesgo por lluvia (próximos 3 días): ${weather.rainRiskLevel}
- Condición actual: ${weather.current.weatherLabel}, ${weather.current.temperatureC}°C, precipitación actual ${weather.current.precipitationMm} mm
- Pronóstico por días:
${dailySummary}

Responde en español con el siguiente formato breve y claro (máximo 250 palabras):
1. **Resumen de impacto climático**: cómo afectan las lluvias previstas a este rubro específico en ${mypeData.distrito ?? "Cusco"}.
2. **3 acciones inmediatas**: medidas concretas de operación, inventario, logística o seguridad para los próximos días.
3. **Oportunidad comercial**: una idea de promoción o servicio adaptado a días de lluvia en Cusco.`;

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: prompt,
    });

    const recommendation =
      response.text?.trim() ||
      "No se pudo generar una recomendación en este momento.";

    return NextResponse.json({
      recommendation,
      model: "gemini-3.5-flash-lite",
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Error al generar recomendación con Gemini:", error);
    return NextResponse.json(
      {
        error:
          "No se pudo generar la recomendación con Gemini. Verifica tu GEMINI_API_KEY.",
      },
      { status: 500 }
    );
  }
}
