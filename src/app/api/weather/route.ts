import { NextResponse } from "next/server";
import { fetchCuscoWeather } from "@/lib/weather";

export async function GET() {
  try {
    const forecast = await fetchCuscoWeather();
    return NextResponse.json(forecast);
  } catch (error) {
    console.error("Error al consultar Open-Meteo:", error);
    return NextResponse.json(
      { error: "No se pudo obtener el pronóstico de lluvia para Cusco." },
      { status: 502 }
    );
  }
}
