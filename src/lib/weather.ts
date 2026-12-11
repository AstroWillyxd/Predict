export interface DailyForecast {
  date: string;
  precipitationSumMm: number;
  precipitationProbabilityMax: number;
  tempMaxC: number;
  tempMinC: number;
  weatherCode: number;
  weatherLabel: string;
}

export interface CuscoWeatherForecast {
  location: string;
  coordinates: {
    latitude: number;
    longitude: number;
  };
  timezone: string;
  current: {
    temperatureC: number;
    precipitationMm: number;
    rainMm: number;
    weatherCode: number;
    weatherLabel: string;
  };
  daily: DailyForecast[];
  rainRiskLevel: "Bajo" | "Moderado" | "Alto";
  fetchedAt: string;
}

const CUSCO_LAT = -13.5319;
const CUSCO_LON = -71.9675;

function describeWeatherCode(code: number): string {
  if (code === 0) return "Despejado";
  if (code === 1 || code === 2) return "Parcialmente nublado";
  if (code === 3) return "Nublado";
  if (code === 45 || code === 48) return "Neblina";
  if (code >= 51 && code <= 55) return "Llovizna";
  if (code >= 61 && code <= 65) return "Lluvia";
  if (code >= 66 && code <= 67) return "Lluvia helada";
  if (code >= 71 && code <= 77) return "Nieve / Granizo";
  if (code >= 80 && code <= 82) return "Chubascos";
  if (code >= 95) return "Tormenta eléctrica";
  return "Condición variable";
}

export async function fetchCuscoWeather(): Promise<CuscoWeatherForecast> {
  const params = new URLSearchParams({
    latitude: String(CUSCO_LAT),
    longitude: String(CUSCO_LON),
    current: "temperature_2m,precipitation,rain,weather_code",
    daily:
      "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max",
    timezone: "America/Lima",
    forecast_days: "5",
  });

  const url = `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
  const response = await fetch(url, { next: { revalidate: 900 } });

  if (!response.ok) {
    throw new Error(`Error al consultar Open-Meteo (${response.status})`);
  }

  const data = await response.json();

  const dailyTimes: string[] = data.daily?.time ?? [];
  const dailyPrecip: number[] = data.daily?.precipitation_sum ?? [];
  const dailyProb: number[] = data.daily?.precipitation_probability_max ?? [];
  const dailyMax: number[] = data.daily?.temperature_2m_max ?? [];
  const dailyMin: number[] = data.daily?.temperature_2m_min ?? [];
  const dailyCodes: number[] = data.daily?.weather_code ?? [];

  const daily: DailyForecast[] = dailyTimes.map((date, idx) => {
    const code = Number(dailyCodes[idx] ?? 0);
    return {
      date,
      precipitationSumMm: Number(dailyPrecip[idx] ?? 0),
      precipitationProbabilityMax: Number(dailyProb[idx] ?? 0),
      tempMaxC: Number(dailyMax[idx] ?? 0),
      tempMinC: Number(dailyMin[idx] ?? 0),
      weatherCode: code,
      weatherLabel: describeWeatherCode(code),
    };
  });

  const next3DaysPrecip = daily
    .slice(0, 3)
    .reduce((acc, d) => acc + d.precipitationSumMm, 0);
  const maxProb = Math.max(
    ...daily.slice(0, 3).map((d) => d.precipitationProbabilityMax),
    0
  );

  let rainRiskLevel: "Bajo" | "Moderado" | "Alto" = "Bajo";
  if (next3DaysPrecip >= 15 || maxProb >= 70) {
    rainRiskLevel = "Alto";
  } else if (next3DaysPrecip >= 3 || maxProb >= 40) {
    rainRiskLevel = "Moderado";
  }

  const currentCode = Number(data.current?.weather_code ?? 0);

  return {
    location: "Cusco, Perú",
    coordinates: { latitude: CUSCO_LAT, longitude: CUSCO_LON },
    timezone: data.timezone ?? "America/Lima",
    current: {
      temperatureC: Number(data.current?.temperature_2m ?? 0),
      precipitationMm: Number(data.current?.precipitation ?? 0),
      rainMm: Number(data.current?.rain ?? 0),
      weatherCode: currentCode,
      weatherLabel: describeWeatherCode(currentCode),
    },
    daily,
    rainRiskLevel,
    fetchedAt: new Date().toISOString(),
  };
}
