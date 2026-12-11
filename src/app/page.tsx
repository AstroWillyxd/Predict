import { Suspense } from "react";
import { connection } from "next/server";
import MypeDashboard from "@/components/MypeDashboard";
import { ensureMypesTable, isDatabaseConfigured, type Mype } from "@/lib/db";
import { fetchCuscoWeather, type CuscoWeatherForecast } from "@/lib/weather";

async function DashboardLoader() {
  await connection();

  let initialWeather: CuscoWeatherForecast | null = null;
  let initialMypes: Mype[] = [];
  const dbConfigured = isDatabaseConfigured();
  let dbWarning: string | null = dbConfigured
    ? null
    : "DATABASE_URL no está configurada. Agrega tu URL de Neon en .env.local para guardar y listar MYPES.";

  try {
    initialWeather = await fetchCuscoWeather();
  } catch (error) {
    console.error("No se pudo precargar el clima de Cusco:", error);
  }

  if (dbConfigured) {
    try {
      const sql = await ensureMypesTable();
      const rows = await sql`
        SELECT id, nombre, ruc, rubro, distrito, descripcion, created_at
        FROM mypes
        ORDER BY created_at DESC
        LIMIT 50
      `;
      initialMypes = rows as Mype[];
    } catch (error) {
      console.error("No se pudieron precargar las MYPES desde Neon:", error);
      dbWarning =
        "No se pudo conectar a Neon PostgreSQL. Verifica tu DATABASE_URL en .env.local.";
    }
  }

  return (
    <MypeDashboard
      initialWeather={initialWeather}
      initialMypes={initialMypes}
      initialDbConfigured={dbConfigured}
      initialDbWarning={dbWarning}
    />
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600">
          Cargando panel de MYPE Clima Cusco...
        </div>
      }
    >
      <DashboardLoader />
    </Suspense>
  );
}
