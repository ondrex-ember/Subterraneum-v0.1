/**
 * Live Olomouc weather (Open-Meteo, zero API key) + Czech everyday & monastic canonical hours
 * + interactive atmosphere preview presets for the Subterraneum title screen.
 */

export type WeatherKind = 'clear' | 'cloudy' | 'fog' | 'rain' | 'snow' | 'storm';
export type DayPhase = 'dawn' | 'day' | 'dusk' | 'night';
export type TimeLabelMode = 'both' | 'canonical' | 'everyday';

export type AtmospherePresetId =
  | 'live'
  | 'dawn_clear'
  | 'dawn_mist'
  | 'sunny_day'
  | 'cloudy_day'
  | 'rainy_day'
  | 'snowy_day'
  | 'storm_day'
  | 'dusk_glow'
  | 'dusk_cloudy'
  | 'moonlit_night'
  | 'cloudy_night'
  | 'foggy_night'
  | 'dark_rain_night'
  | 'snowy_night'
  | 'storm_night';

export interface TitleAtmosphere {
  presetId: AtmospherePresetId;
  source: 'live' | 'scriptorium' | 'fallback' | 'preview';
  hour: number;
  /** Approximate solar altitude at Olomouc (degrees); omitted for title preview presets. */
  solarElevation?: number;
  dayPhase: DayPhase;
  weather: WeatherKind;
  weatherLabel: string;
  everydayLabel: string;
  canonicalLabel: string;
  temperatureC: number | null;
  windKmh: number;
  /** Synodic lunar illumination 0..1 */
  moonIllumination: number;
  /** Whether votive candles flanking the stone cross should be lit */
  candlesLit: boolean;
  /** Audio intensities 0..1 */
  rainIntensity: number;
  windIntensity: number;
  stormIntensity: number;
  /** Another day than today, when the author tries a season out (adminTrial.ts). */
  day?: Date;
}

const OLOMOUC_LAT = 49.5938;
const OLOMOUC_LON = 17.2509;
const WEATHER_CACHE_KEY = 'subterraneum.olomouc.weather.v1';
const TIME_MODE_KEY = 'subterraneum.title.timeMode.v1';
const CACHE_TTL_MS = 30 * 60 * 1000;

interface CachedWeather {
  fetchedAt: number;
  weather: WeatherKind;
  temperatureC: number;
  windKmh: number;
}

export const WEATHER_LABELS: Record<WeatherKind, string> = {
  clear: 'Jasno',
  cloudy: 'Zataženo',
  fog: 'Mlha',
  rain: 'Déšť',
  snow: 'Sníh',
  storm: 'Bouřka',
};

export const ATMOSPHERE_PRESET_ORDER: readonly AtmospherePresetId[] = [
  'live',
  'dawn_clear',
  'dawn_mist',
  'sunny_day',
  'cloudy_day',
  'rainy_day',
  'snowy_day',
  'storm_day',
  'dusk_glow',
  'dusk_cloudy',
  'moonlit_night',
  'cloudy_night',
  'foggy_night',
  'dark_rain_night',
  'snowy_night',
  'storm_night',
];

export const ATMOSPHERE_PRESET_NAMES: Record<AtmospherePresetId, string> = {
  live: 'Živě · Olomouc',
  dawn_clear: 'Náhled · Jasný úsvit',
  dawn_mist: 'Náhled · Ranní mlha',
  sunny_day: 'Náhled · Slunečný den',
  cloudy_day: 'Náhled · Zatažený den',
  rainy_day: 'Náhled · Deštivý den',
  snowy_day: 'Náhled · Zimní den',
  storm_day: 'Náhled · Denní bouřka',
  dusk_glow: 'Náhled · Jasný podvečer',
  dusk_cloudy: 'Náhled · Zatažený podvečer',
  moonlit_night: 'Náhled · Měsíční noc',
  cloudy_night: 'Náhled · Zatažená noc',
  foggy_night: 'Náhled · Noční mlha',
  dark_rain_night: 'Náhled · Deštivá noc',
  snowy_night: 'Náhled · Zasněžená noc',
  storm_night: 'Náhled · Noční bouřka',
};

/** Maps WMO weather interpretation code (Open-Meteo) into our 6 visual/audio states. */
export function wmoToWeatherKind(code: number): WeatherKind {
  if (!Number.isFinite(code)) return 'cloudy';
  if (code === 0 || code === 1) return 'clear';
  if (code === 2 || code === 3) return 'cloudy';
  if (code === 45 || code === 48) return 'fog';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code === 95 || code === 96 || code === 99) return 'storm';
  return 'cloudy';
}

export function hourToDayPhase(hour: number): DayPhase {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 5 && h < 8) return 'dawn';
  if (h >= 8 && h < 17) return 'day';
  if (h >= 17 && h < 20.5) return 'dusk';
  return 'night';
}

export function hourToEverydayLabel(hour: number): string {
  const h = Math.floor(((hour % 24) + 24) % 24);
  if (h < 5) return 'Noc';
  if (h < 7) return 'Úsvit';
  if (h < 10) return 'Ráno';
  if (h < 12) return 'Dopoledne';
  if (h < 14) return 'Poledne';
  if (h < 17) return 'Odpoledne';
  if (h < 19) return 'Podvečer';
  if (h < 21) return 'Večer';
  return 'Noc';
}

/** The same name when the height of the sun is known: dawn and dusk move with the year, the clock does not. */
export function sunEverydayLabel(hour: number, elevation: number): string {
  const h = ((hour % 24) + 24) % 24;
  if (h < 12) {
    if (elevation < -6) return h < 4 ? 'Noc' : 'Před úsvitem';
    if (elevation < 1) return 'Úsvit';
    return h < 10 ? 'Ráno' : 'Dopoledne';
  }
  if (h < 14) return 'Poledne';
  if (elevation >= 5) return h < 17 ? 'Odpoledne' : 'Podvečer';
  if (elevation >= 0) return 'Podvečer';
  if (elevation >= -6) return 'Soumrak';
  return h < 22 ? 'Večer' : 'Noc';
}

export function hourToCanonicalLabel(hour: number): string {
  const h = Math.floor(((hour % 24) + 24) % 24);
  if (h < 4) return 'Matutinum';
  if (h < 6) return 'Laudes';
  if (h < 9) return 'Prima';
  if (h < 11) return 'Tercie';
  if (h < 14) return 'Sexta';
  if (h < 17) return 'Nona';
  if (h < 20) return 'Nešpory';
  if (h < 22) return 'Kompleta';
  return 'Vigiliae';
}

export function formatTimePhaseLabel(atmo: Pick<TitleAtmosphere, 'everydayLabel' | 'canonicalLabel'>, mode: TimeLabelMode): string {
  if (mode === 'canonical') return atmo.canonicalLabel;
  if (mode === 'everyday') return atmo.everydayLabel;
  return `${atmo.everydayLabel} · ${atmo.canonicalLabel}`;
}

export function nextTimeLabelMode(mode: TimeLabelMode): TimeLabelMode {
  if (mode === 'both') return 'canonical';
  if (mode === 'canonical') return 'everyday';
  return 'both';
}

export function nextAtmospherePreset(id: AtmospherePresetId): AtmospherePresetId {
  const idx = ATMOSPHERE_PRESET_ORDER.indexOf(id);
  return ATMOSPHERE_PRESET_ORDER[(idx + 1) % ATMOSPHERE_PRESET_ORDER.length];
}

/** Synodic moon illumination (0 = new moon, 1 = full moon). */
export function computeMoonIllumination(date: Date = new Date()): number {
  const synodicDays = 29.53058867;
  const knownNewMoonMs = Date.UTC(2000, 0, 6, 18, 14, 0);
  const days = (date.getTime() - knownNewMoonMs) / 86_400_000;
  const phase = (((days % synodicDays) + synodicDays) % synodicDays) / synodicDays;
  return 0.5 * (1 - Math.cos(phase * Math.PI * 2));
}

export function buildAtmosphere(params: {
  presetId: AtmospherePresetId;
  source: TitleAtmosphere['source'];
  hour: number;
  weather: WeatherKind;
  temperatureC: number | null;
  windKmh?: number;
  moonIllumination?: number;
  solarElevation?: number;
}): TitleAtmosphere {
  const hour = ((params.hour % 24) + 24) % 24;
  const dayPhase = hourToDayPhase(hour);
  const weather = params.weather;
  const windKmh = Math.max(0, params.windKmh ?? (weather === 'storm' ? 32 : weather === 'rain' ? 16 : 8));
  const moonIllumination = Math.max(0, Math.min(1, params.moonIllumination ?? computeMoonIllumination()));

  const candlesLit =
    dayPhase === 'night' ||
    dayPhase === 'dusk' ||
    weather === 'storm' ||
    (dayPhase === 'dawn' && (weather === 'fog' || weather === 'rain' || weather === 'snow'));

  const rainIntensity = weather === 'storm' ? 1.0 : weather === 'rain' ? 0.72 : 0;
  const stormIntensity = weather === 'storm' ? 1.0 : 0;
  const windIntensity =
    weather === 'storm'
      ? 0.85
      : weather === 'rain'
        ? 0.35
        : weather === 'fog'
          ? 0.28
          : weather === 'snow'
            ? 0.32
            : dayPhase === 'night'
              ? 0.18
              : Math.min(0.45, Math.max(0, (windKmh - 14) / 35));

  return {
    presetId: params.presetId,
    source: params.source,
    hour,
    solarElevation: params.solarElevation,
    dayPhase,
    weather,
    weatherLabel: WEATHER_LABELS[weather],
    everydayLabel: params.solarElevation === undefined ? hourToEverydayLabel(hour) : sunEverydayLabel(hour, params.solarElevation),
    canonicalLabel: hourToCanonicalLabel(hour),
    temperatureC: params.temperatureC !== null ? Math.round(params.temperatureC) : null,
    windKmh,
    moonIllumination,
    candlesLit,
    rainIntensity,
    windIntensity,
    stormIntensity,
  };
}

export function getPresetAtmosphere(presetId: Exclude<AtmospherePresetId, 'live'>): TitleAtmosphere {
  switch (presetId) {
    case 'dawn_clear':
      return buildAtmosphere({
        presetId,
        source: 'preview',
        hour: 6.0,
        weather: 'clear',
        temperatureC: 8,
        windKmh: 6,
      });
    case 'dawn_mist':
      return buildAtmosphere({
        presetId,
        source: 'preview',
        hour: 6.25,
        weather: 'fog',
        temperatureC: 7,
        windKmh: 5,
      });
    case 'sunny_day':
      return buildAtmosphere({
        presetId,
        source: 'preview',
        hour: 13.0,
        weather: 'clear',
        temperatureC: 18,
        windKmh: 7,
      });
    case 'cloudy_day':
      return buildAtmosphere({
        presetId,
        source: 'preview',
        hour: 11.5,
        weather: 'cloudy',
        temperatureC: 13,
        windKmh: 11,
      });
    case 'rainy_day':
      return buildAtmosphere({
        presetId,
        source: 'preview',
        hour: 15.0,
        weather: 'rain',
        temperatureC: 9,
        windKmh: 18,
      });
    case 'snowy_day':
      return buildAtmosphere({
        presetId,
        source: 'preview',
        hour: 10.5,
        weather: 'snow',
        temperatureC: -2,
        windKmh: 12,
      });
    case 'storm_day':
      return buildAtmosphere({
        presetId,
        source: 'preview',
        hour: 16.0,
        weather: 'storm',
        temperatureC: 14,
        windKmh: 34,
      });
    case 'dusk_glow':
      return buildAtmosphere({
        presetId,
        source: 'preview',
        hour: 18.5,
        weather: 'clear',
        temperatureC: 12,
        windKmh: 9,
      });
    case 'dusk_cloudy':
      return buildAtmosphere({
        presetId,
        source: 'preview',
        hour: 19.25,
        weather: 'cloudy',
        temperatureC: 9,
        windKmh: 12,
      });
    case 'moonlit_night':
      return buildAtmosphere({
        presetId,
        source: 'preview',
        hour: 23.25,
        weather: 'clear',
        temperatureC: 4,
        windKmh: 6,
        moonIllumination: 0.94,
      });
    case 'cloudy_night':
      return buildAtmosphere({
        presetId,
        source: 'preview',
        hour: 22.25,
        weather: 'cloudy',
        temperatureC: 6,
        windKmh: 10,
        moonIllumination: 0.45,
      });
    case 'foggy_night':
      return buildAtmosphere({
        presetId,
        source: 'preview',
        hour: 0.5,
        weather: 'fog',
        temperatureC: 3,
        windKmh: 4,
        moonIllumination: 0.25,
      });
    case 'dark_rain_night':
      return buildAtmosphere({
        presetId,
        source: 'preview',
        hour: 1.5,
        weather: 'rain',
        temperatureC: 5,
        windKmh: 21,
        moonIllumination: 0.05,
      });
    case 'snowy_night':
      return buildAtmosphere({
        presetId,
        source: 'preview',
        hour: 23.75,
        weather: 'snow',
        temperatureC: -4,
        windKmh: 11,
        moonIllumination: 0.55,
      });
    case 'storm_night':
      return buildAtmosphere({
        presetId,
        source: 'preview',
        hour: 22.5,
        weather: 'storm',
        temperatureC: 6,
        windKmh: 36,
        moonIllumination: 0.12,
      });
  }
}

const pragueClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Prague', year: 'numeric', month: 'numeric', day: 'numeric',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
/** The monastery lives in Olomouc, even if the device is in another time zone. */
export function olomoucClock(now: Date) {
  const values = Object.fromEntries(pragueClock.formatToParts(now).map(p => [p.type, Number(p.value)]));
  const { year, month, day, hour, minute } = values;
  const localAsUtc = Date.UTC(year, month - 1, day, hour, minute);
  const utcOffset = (localAsUtc - Math.floor(now.getTime() / 60000) * 60000) / 3600000;
  return { year, month: month - 1, day, hour: hour + minute / 60, utcOffset };
}

/** Seasonal position of the sun over Olomouc in degrees, azimuth from north through east.
 * No external astronomy call; includes Prague's DST and longitude. */
export function olomoucSun(now: Date, localHour = olomoucClock(now).hour): {elevation: number; azimuth: number} {
  const c = olomoucClock(now), rad = Math.PI / 180;
  const day = (Date.UTC(c.year, c.month, c.day) - Date.UTC(c.year, 0, 0)) / 86400000;
  const b = (day - 81) * 2 * Math.PI / 365;
  const equationOfTime = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
  const decl = 23.44 * Math.sin((day - 81) * 2 * Math.PI / 365.24) * rad;
  const solarHour = localHour - c.utcOffset + OLOMOUC_LON / 15 + equationOfTime / 60;
  const h = (solarHour - 12) * 15 * rad, lat = OLOMOUC_LAT * rad;
  const elevation = Math.asin(Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(h)) / rad;
  const azimuth = (Math.atan2(Math.sin(h), Math.cos(h) * Math.sin(lat) - Math.tan(decl) * Math.cos(lat)) / rad + 540) % 360;
  return {elevation, azimuth};
}
export function olomoucSolarElevation(now: Date, localHour = olomoucClock(now).hour): number {
  return olomoucSun(now, localHour).elevation;
}

/** Optional query-string override when launched from Scriptorium (?weather=rain&hour=21&temp=8). */
export function parseScriptoriumAtmosphere(search: string, now: Date = new Date()): TitleAtmosphere | null {
  const params = new URLSearchParams(search);
  const rawWeather = (params.get('weather') ?? '').toLowerCase();
  const validWeather: WeatherKind | null =
    rawWeather === 'clear' ||
    rawWeather === 'cloudy' ||
    rawWeather === 'fog' ||
    rawWeather === 'rain' ||
    rawWeather === 'snow' ||
    rawWeather === 'storm'
      ? rawWeather
      : null;

  const rawHour = params.get('hour');
  const parsedHour = rawHour !== null && rawHour !== '' ? Number(rawHour) : NaN;
  const hasHour = Number.isFinite(parsedHour) && parsedHour >= 0 && parsedHour < 24;

  if (!validWeather && !hasHour) return null;

  const rawTemp = params.get('temp');
  const parsedTemp = rawTemp !== null && rawTemp !== '' ? Number(rawTemp) : NaN;
  const hour = hasHour ? parsedHour : olomoucClock(now).hour;

  return buildAtmosphere({
    presetId: 'live',
    source: 'scriptorium',
    hour,
    weather: validWeather ?? 'cloudy',
    temperatureC: Number.isFinite(parsedTemp) ? Math.max(-30, Math.min(45, parsedTemp)) : null,
    moonIllumination: computeMoonIllumination(now),
    solarElevation: olomoucSolarElevation(now, hour),
  });
}

/** Offline deterministic fallback based on date & season so title screen always feels alive. */
export function fallbackOlomoucAtmosphere(now: Date = new Date()): TitleAtmosphere {
  const {year, month, day, hour} = olomoucClock(now);
  const dayHash = (year * 372 + month * 31 + day) % 12;
  const weather: WeatherKind =
    dayHash < 4 ? 'clear' : dayHash < 7 ? 'cloudy' : dayHash < 9 ? 'fog' : dayHash < 11 ? 'rain' : month <= 1 || month === 11 ? 'snow' : 'rain';
  const seasonalBase = [0, 2, 7, 12, 17, 20, 22, 21, 16, 10, 5, 1][month] ?? 10;
  const diurnalOffset = Math.sin(((hour - 8) / 24) * Math.PI * 2) * 3.5;

  return buildAtmosphere({
    presetId: 'live',
    source: 'fallback',
    hour,
    weather,
    temperatureC: Math.round(seasonalBase + diurnalOffset),
    moonIllumination: computeMoonIllumination(now),
    solarElevation: olomoucSolarElevation(now, hour),
  });
}

function readWeatherCache(nowMs: number): CachedWeather | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(WEATHER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedWeather>;
    if (
      typeof parsed.fetchedAt === 'number' &&
      nowMs - parsed.fetchedAt < CACHE_TTL_MS &&
      typeof parsed.temperatureC === 'number' &&
      typeof parsed.windKmh === 'number' &&
      typeof parsed.weather === 'string' &&
      Object.hasOwn(WEATHER_LABELS, parsed.weather)
    ) {
      return parsed as CachedWeather;
    }
    return null;
  } catch {
    return null;
  }
}

function writeWeatherCache(entry: CachedWeather): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(entry));
  } catch {
    // Ignore storage failures cleanly
  }
}

export function readTimeLabelMode(): TimeLabelMode {
  if (typeof window === 'undefined') return 'both';
  try {
    const raw = window.localStorage.getItem(TIME_MODE_KEY);
    if (raw === 'both' || raw === 'canonical' || raw === 'everyday') return raw;
    return 'both';
  } catch {
    return 'both';
  }
}

export function saveTimeLabelMode(mode: TimeLabelMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TIME_MODE_KEY, mode);
  } catch {
    // Ignore storage failures
  }
}

/**
 * Fetches live Olomouc weather from Open-Meteo (free, no API key) with 30-min cache and clean fallback.
 */
export async function fetchLiveOlomoucAtmosphere(signal?: AbortSignal): Promise<TitleAtmosphere> {
  const now = new Date();
  if (typeof window !== 'undefined') {
    const linked = parseScriptoriumAtmosphere(window.location.search, now);
    if (linked) return linked;
  }

  const hour = olomoucClock(now).hour;
  const cached = readWeatherCache(now.getTime());
  if (cached) {
    return buildAtmosphere({
      presetId: 'live',
      source: 'live',
      hour,
      weather: cached.weather,
      temperatureC: cached.temperatureC,
      windKmh: cached.windKmh,
      moonIllumination: computeMoonIllumination(now),
      solarElevation: olomoucSolarElevation(now, hour),
    });
  }

  const url = `https://api.open-meteo.com/v1/forecast?latitude=${OLOMOUC_LAT}&longitude=${OLOMOUC_LON}&current=temperature_2m,weather_code,wind_speed_10m&timezone=Europe%2FPrague`;
  try {
    const res = await fetch(url, { signal, cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as {
      current?: { temperature_2m?: number; weather_code?: number; wind_speed_10m?: number };
    };
    const cur = data.current;
    if (!cur || typeof cur.weather_code !== 'number') {
      throw new Error('Missing Open-Meteo current block');
    }
    const weather = wmoToWeatherKind(cur.weather_code);
    const temperatureC = typeof cur.temperature_2m === 'number' ? cur.temperature_2m : 10;
    const windKmh = typeof cur.wind_speed_10m === 'number' ? cur.wind_speed_10m : 10;
    writeWeatherCache({ fetchedAt: now.getTime(), weather, temperatureC, windKmh });

    return buildAtmosphere({
      presetId: 'live',
      source: 'live',
      hour,
      weather,
      temperatureC,
      windKmh,
      moonIllumination: computeMoonIllumination(now),
      solarElevation: olomoucSolarElevation(now, hour),
    });
  } catch {
    return fallbackOlomoucAtmosphere(now);
  }
}

/** Reuse the last valid weather between poll intervals; never fetch per frame. */
export function refreshOlomoucClock(previous: TitleAtmosphere, now = new Date(), search = ''): TitleAtmosphere {
  const linked = parseScriptoriumAtmosphere(search, now);
  if (linked) return linked;
  if (previous.source === 'fallback') return fallbackOlomoucAtmosphere(now);
  const hour = olomoucClock(now).hour;
  return buildAtmosphere({...previous, hour, moonIllumination: computeMoonIllumination(now), solarElevation: olomoucSolarElevation(now, hour)});
}
export function initialOlomoucAtmosphere(now = new Date()): TitleAtmosphere {
  const linked = typeof window !== 'undefined' ? parseScriptoriumAtmosphere(window.location.search, now) : null;
  if (linked) return linked;
  const cached = readWeatherCache(now.getTime());
  return cached ? refreshOlomoucClock(buildAtmosphere({presetId:'live',source:'live',hour:olomoucClock(now).hour,...cached}),now) : fallbackOlomoucAtmosphere(now);
}
