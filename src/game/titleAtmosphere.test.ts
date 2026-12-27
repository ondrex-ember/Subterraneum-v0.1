import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ATMOSPHERE_PRESET_ORDER,
  buildAtmosphere,
  computeMoonIllumination,
  formatTimePhaseLabel,
  getPresetAtmosphere,
  hourToCanonicalLabel,
  hourToDayPhase,
  hourToEverydayLabel,
  nextAtmospherePreset,
  nextTimeLabelMode,
  parseScriptoriumAtmosphere,
  wmoToWeatherKind,
} from './titleAtmosphere';

test('WMO weather codes map accurately to clear, cloudy, fog, rain, snow, storm', () => {
  assert.equal(wmoToWeatherKind(0), 'clear');
  assert.equal(wmoToWeatherKind(3), 'cloudy');
  assert.equal(wmoToWeatherKind(45), 'fog');
  assert.equal(wmoToWeatherKind(61), 'rain');
  assert.equal(wmoToWeatherKind(73), 'snow');
  assert.equal(wmoToWeatherKind(95), 'storm');
});

test('everyday and canonical monastic hours both format and cycle cleanly', () => {
  assert.equal(hourToDayPhase(6), 'dawn');
  assert.equal(hourToDayPhase(13), 'day');
  assert.equal(hourToDayPhase(18.5), 'dusk');
  assert.equal(hourToDayPhase(23), 'night');

  assert.equal(hourToEverydayLabel(18), 'Podvečer');
  assert.equal(hourToCanonicalLabel(18), 'Nešpory');
  assert.equal(hourToCanonicalLabel(2), 'Matutinum');

  const atmo = buildAtmosphere({
    presetId: 'live',
    source: 'live',
    hour: 18.5,
    weather: 'rain',
    temperatureC: 8,
  });
  assert.equal(formatTimePhaseLabel(atmo, 'both'), 'Podvečer · Nešpory');
  assert.equal(formatTimePhaseLabel(atmo, 'canonical'), 'Nešpory');
  assert.equal(formatTimePhaseLabel(atmo, 'everyday'), 'Podvečer');
  assert.equal(nextTimeLabelMode('both'), 'canonical');
  assert.equal(nextTimeLabelMode('canonical'), 'everyday');
  assert.equal(nextTimeLabelMode('everyday'), 'both');
});

test('candles light at night, dusk, and storm, and stay unlit during clear midday', () => {
  const midday = getPresetAtmosphere('sunny_day');
  assert.equal(midday.candlesLit, false);
  assert.equal(midday.rainIntensity, 0);

  const night = getPresetAtmosphere('moonlit_night');
  assert.equal(night.candlesLit, true);
  assert.ok(night.moonIllumination > 0.8);

  const storm = getPresetAtmosphere('storm_night');
  assert.equal(storm.candlesLit, true);
  assert.equal(storm.stormIntensity, 1);
  assert.equal(storm.rainIntensity, 1);
});

test('atmosphere preview cycle wraps through all presets back to live', () => {
  let cur = ATMOSPHERE_PRESET_ORDER[0];
  for (let i = 0; i < ATMOSPHERE_PRESET_ORDER.length; i++) {
    cur = nextAtmospherePreset(cur);
  }
  assert.equal(cur, 'live');
});

test('Scriptorium query override parses weather, hour, and temperature', () => {
  const parsed = parseScriptoriumAtmosphere('?weather=storm&hour=21&temp=7');
  assert.ok(parsed);
  assert.equal(parsed.source, 'scriptorium');
  assert.equal(parsed.weather, 'storm');
  assert.equal(parsed.dayPhase, 'night');
  assert.equal(parsed.temperatureC, 7);
  assert.equal(parsed.candlesLit, true);
});

test('synodic moon illumination stays strictly within [0, 1]', () => {
  const illum = computeMoonIllumination(new Date(Date.UTC(2026, 6, 15)));
  assert.ok(illum >= 0 && illum <= 1);
});
