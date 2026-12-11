"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Building2,
  Cloud,
  CloudDrizzle,
  CloudLightning,
  CloudRain,
  Database,
  Loader2,
  MapPin,
  RefreshCw,
  Sparkles,
  Sun,
  Thermometer,
} from "lucide-react";
import type { Mype } from "@/lib/db";
import type { CuscoWeatherForecast } from "@/lib/weather";

interface MypeDashboardProps {
  initialWeather: CuscoWeatherForecast | null;
  initialMypes: Mype[];
  initialDbConfigured: boolean;
  initialDbWarning: string | null;
}

const RUBROS = [
  "Turismo y Agencias",
  "Gastronomía / Restaurante",
  "Comercio / Bodega",
  "Textil y Artesanía",
  "Construcción / Ferretería",
  "Agricultura / Agroindustria",
  "Transporte / Delivery",
  "Servicios Profesionales",
  "Otro",
];

const DISTRITOS_CUSCO = [
  "Cusco",
  "Wanchaq",
  "Santiago",
  "San Sebastián",
  "San Jerónimo",
  "Poroy",
  "Saylla",
  "Ccorca",
];

function WeatherIcon({ code, className }: { code: number; className?: string }) {
  if (code >= 95) return <CloudLightning className={className} />;
  if (code >= 61) return <CloudRain className={className} />;
  if (code >= 51) return <CloudDrizzle className={className} />;
  if (code === 0) return <Sun className={className} />;
  return <Cloud className={className} />;
}

function formatShortDate(dateStr: string): string {
  const [year, month, day] = dateStr.split("-").map(Number);
  const date = new Date(year, (month ?? 1) - 1, day ?? 1);
  return date.toLocaleDateString("es-PE", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function RiskBadge({ level }: { level: "Bajo" | "Moderado" | "Alto" }) {
  const styles =
    level === "Alto"
      ? "bg-red-100 text-red-800 border-red-200"
      : level === "Moderado"
        ? "bg-amber-100 text-amber-800 border-amber-200"
        : "bg-emerald-100 text-emerald-800 border-emerald-200";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${styles}`}
    >
      <CloudRain className="h-3.5 w-3.5" />
      Riesgo de lluvia: {level}
    </span>
  );
}

function RecommendationContent({ text }: { text: string }) {
  const lines = text.split("\n").filter((line) => line.trim().length > 0);
  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-slate-700">
      {lines.map((line, index) => {
        const parts = line.split(/(\*\*[^*]+\*\*)/g);
        return (
          <p key={index}>
            {parts.map((part, i) =>
              part.startsWith("**") && part.endsWith("**") ? (
                <strong key={i} className="font-semibold text-slate-900">
                  {part.slice(2, -2)}
                </strong>
              ) : (
                <span key={i}>{part}</span>
              )
            )}
          </p>
        );
      })}
    </div>
  );
}

export default function MypeDashboard({
  initialWeather,
  initialMypes,
  initialDbConfigured,
  initialDbWarning,
}: MypeDashboardProps) {
  const [mypes, setMypes] = useState<Mype[]>(initialMypes);
  const [dbConfigured, setDbConfigured] = useState<boolean>(initialDbConfigured);
  const [dbWarning, setDbWarning] = useState<string | null>(initialDbWarning);
  const [loadingMypes, setLoadingMypes] = useState<boolean>(false);

  const [selectedMype, setSelectedMype] = useState<Mype | null>(
    initialMypes[0] ?? null
  );

  // Form state
  const [nombre, setNombre] = useState("");
  const [ruc, setRuc] = useState("");
  const [rubro, setRubro] = useState(RUBROS[0]);
  const [distrito, setDistrito] = useState(DISTRITOS_CUSCO[0]);
  const [descripcion, setDescripcion] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formMessage, setFormMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Weather state
  const [weather, setWeather] = useState<CuscoWeatherForecast | null>(
    initialWeather
  );
  const [loadingWeather, setLoadingWeather] = useState<boolean>(!initialWeather);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  // Gemini recommendation state
  const [recommendation, setRecommendation] = useState<string | null>(null);
  const [loadingRec, setLoadingRec] = useState<boolean>(false);
  const [recError, setRecError] = useState<string | null>(null);

  async function loadMypes() {
    setLoadingMypes(true);
    try {
      const res = await fetch("/api/mypes");
      const data = await res.json();
      setDbConfigured(Boolean(data.configured));
      if (!data.configured && data.message) {
        setDbWarning(data.message);
      } else if (data.error) {
        setDbWarning(data.error);
      } else {
        setDbWarning(null);
      }
      const list: Mype[] = data.mypes ?? [];
      setMypes(list);
      if (list.length > 0 && !selectedMype) {
        setSelectedMype(list[0]);
      }
    } catch {
      setDbWarning("No se pudo consultar la lista de MYPES.");
    } finally {
      setLoadingMypes(false);
    }
  }

  async function refreshWeather() {
    setLoadingWeather(true);
    setWeatherError(null);
    try {
      const res = await fetch("/api/weather");
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Error al consultar el clima.");
      }
      setWeather(data);
    } catch (err) {
      setWeatherError(
        err instanceof Error ? err.message : "Error al consultar Open-Meteo."
      );
    } finally {
      setLoadingWeather(false);
    }
  }

  async function generateRecommendation(mypeTarget: Mype) {
    setLoadingRec(true);
    setRecError(null);
    try {
      const res = await fetch("/api/recommendations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mype: mypeTarget,
          weather,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "No se pudo generar la recomendación.");
      }
      setRecommendation(data.recommendation);
    } catch (err) {
      setRecError(
        err instanceof Error
          ? err.message
          : "Error al conectar con la API de Gemini."
      );
    } finally {
      setLoadingRec(false);
    }
  }



  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFormMessage(null);

    try {
      const res = await fetch("/api/mypes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre,
          ruc,
          rubro,
          distrito,
          descripcion,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Error al registrar la MYPE.");
      }

      const created: Mype = data.mype;
      setMypes((prev) => [created, ...prev]);
      setSelectedMype(created);
      setNombre("");
      setRuc("");
      setDescripcion("");
      setFormMessage({
        type: "success",
        text: `MYPE "${created.nombre}" registrada en Neon correctamente.`,
      });

      // Generar recomendación automáticamente para la MYPE recién registrada
      await generateRecommendation(created);
    } catch (err) {
      setFormMessage({
        type: "error",
        text:
          err instanceof Error ? err.message : "No se pudo registrar la MYPE.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-sky-50/40">
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-sky-600 text-white shadow-sm">
                <CloudRain className="h-5 w-5" />
              </span>
              <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                MYPE Clima Cusco
              </h1>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Registro en Neon PostgreSQL • Pronóstico Open-Meteo •
              Recomendaciones con Gemini
            </p>
          </div>
          {weather && <RiskBadge level={weather.rainRiskLevel} />}
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {(!dbConfigured || dbWarning) && (
          <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold">Configuración pendiente</p>
              <p className="mt-0.5 text-amber-800">{dbWarning}</p>
            </div>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Columna izquierda: Registro y listado de MYPES */}
          <section className="space-y-6 lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center gap-2">
                <Building2 className="h-5 w-5 text-sky-600" />
                <h2 className="text-lg font-semibold text-slate-900">
                  Registrar MYPE
                </h2>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="nombre"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Nombre del negocio *
                  </label>
                  <input
                    id="nombre"
                    type="text"
                    required
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    placeholder="Ej. Café Andino Cusco"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="ruc"
                      className="block text-sm font-medium text-slate-700"
                    >
                      RUC (opcional)
                    </label>
                    <input
                      id="ruc"
                      type="text"
                      maxLength={11}
                      value={ruc}
                      onChange={(e) => setRuc(e.target.value)}
                      placeholder="20123456789"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="distrito"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Distrito (Cusco) *
                    </label>
                    <select
                      id="distrito"
                      value={distrito}
                      onChange={(e) => setDistrito(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                    >
                      {DISTRITOS_CUSCO.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="rubro"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Rubro / Sector *
                  </label>
                  <select
                    id="rubro"
                    value={rubro}
                    onChange={(e) => setRubro(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                  >
                    {RUBROS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="descripcion"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Descripción breve (opcional)
                  </label>
                  <textarea
                    id="descripcion"
                    rows={2}
                    value={descripcion}
                    onChange={(e) => setDescripcion(e.target.value)}
                    placeholder="Ej. Venta de café de especialidad y repostería cerca a la Plaza de Armas."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                  />
                </div>

                {formMessage && (
                  <p
                    className={`rounded-lg px-3 py-2 text-xs font-medium ${
                      formMessage.type === "success"
                        ? "bg-emerald-50 text-emerald-800"
                        : "bg-red-50 text-red-800"
                    }`}
                  >
                    {formMessage.text}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Guardando en Neon...
                    </>
                  ) : (
                    <>
                      <Database className="h-4 w-4" />
                      Registrar MYPE
                    </>
                  )}
                </button>
              </form>
            </div>

            {/* Lista de MYPES registradas */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900">
                  MYPES registradas ({mypes.length})
                </h2>
                <button
                  type="button"
                  onClick={loadMypes}
                  className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:text-sky-800"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Actualizar
                </button>
              </div>

              {loadingMypes ? (
                <div className="flex items-center gap-2 py-6 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Cargando MYPES desde Neon...
                </div>
              ) : mypes.length === 0 ? (
                <p className="py-4 text-sm text-slate-500">
                  Aún no hay MYPES registradas. Usa el formulario para agregar la
                  primera.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {mypes.map((m) => {
                    const isSelected = selectedMype?.id === m.id;
                    return (
                      <li key={m.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedMype(m);
                            setRecommendation(null);
                            setRecError(null);
                          }}
                          className={`w-full rounded-xl border p-3 text-left transition ${
                            isSelected
                              ? "border-sky-500 bg-sky-50/70 ring-1 ring-sky-500"
                              : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-900">
                              {m.nombre}
                            </span>
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                              {m.distrito}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-600">
                            {m.rubro}
                            {m.ruc ? ` • RUC ${m.ruc}` : ""}
                          </p>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>

          {/* Columna derecha: Pronóstico Cusco + Recomendación Gemini */}
          <section className="space-y-6 lg:col-span-7">
            {/* Pronóstico Open-Meteo */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-sky-600" />
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">
                      Pronóstico de lluvia — Cusco
                    </h2>
                    <p className="text-xs text-slate-500">
                      Fuente: Open-Meteo (-13.5319, -71.9675)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={refreshWeather}
                  disabled={loadingWeather}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${loadingWeather ? "animate-spin" : ""}`}
                  />
                  Actualizar clima
                </button>
              </div>

              {weatherError && (
                <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                  {weatherError}
                </p>
              )}

              {loadingWeather && !weather ? (
                <div className="flex items-center gap-2 py-8 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Consultando Open-Meteo...
                </div>
              ) : weather ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-sky-50/70 p-4">
                    <div className="flex items-center gap-3">
                      <WeatherIcon
                        code={weather.current.weatherCode}
                        className="h-10 w-10 text-sky-600"
                      />
                      <div>
                        <p className="text-2xl font-bold text-slate-900">
                          {weather.current.temperatureC}°C
                        </p>
                        <p className="text-sm text-slate-600">
                          {weather.current.weatherLabel} ahora en Cusco
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-slate-700">
                      <div className="flex items-center gap-1.5">
                        <CloudRain className="h-4 w-4 text-sky-600" />
                        <span>
                          Precipitación actual:{" "}
                          <strong>{weather.current.precipitationMm} mm</strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                    {weather.daily.map((day) => (
                      <div
                        key={day.date}
                        className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-center"
                      >
                        <p className="text-xs font-semibold capitalize text-slate-700">
                          {formatShortDate(day.date)}
                        </p>
                        <div className="my-2 flex justify-center">
                          <WeatherIcon
                            code={day.weatherCode}
                            className="h-6 w-6 text-sky-600"
                          />
                        </div>
                        <p className="text-xs font-medium text-slate-800">
                          {day.precipitationSumMm} mm
                        </p>
                        <p className="text-[11px] text-sky-700">
                          Prob. {day.precipitationProbabilityMax}%
                        </p>
                        <p className="mt-1 flex items-center justify-center gap-1 text-[11px] text-slate-500">
                          <Thermometer className="h-3 w-3" />
                          {Math.round(day.tempMinC)}° / {Math.round(day.tempMaxC)}°
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Recomendación con Gemini */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-indigo-600" />
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">
                      Recomendación inteligente (Gemini)
                    </h2>
                    <p className="text-xs text-slate-500">
                      {selectedMype
                        ? `Para ${selectedMype.nombre} (${selectedMype.rubro} — ${selectedMype.distrito})`
                        : "Selecciona o registra una MYPE para analizar"}
                    </p>
                  </div>
                </div>

                {selectedMype && (
                  <button
                    type="button"
                    onClick={() => generateRecommendation(selectedMype)}
                    disabled={loadingRec}
                    className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {loadingRec ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Analizando...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5" />
                        Generar recomendación
                      </>
                    )}
                  </button>
                )}
              </div>

              {recError && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                  {recError}
                </div>
              )}

              {loadingRec ? (
                <div className="flex items-center gap-2 py-8 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                  Gemini está analizando el pronóstico de lluvia en Cusco para tu
                  MYPE...
                </div>
              ) : recommendation ? (
                <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-4">
                  <RecommendationContent text={recommendation} />
                </div>
              ) : (
                <p className="py-4 text-sm text-slate-500">
                  {selectedMype
                    ? 'Haz clic en "Generar recomendación" para recibir consejos personalizados según el pronóstico de lluvia.'
                    : "Registra una MYPE o selecciona una de la lista para obtener recomendaciones de Gemini."}
                </p>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
