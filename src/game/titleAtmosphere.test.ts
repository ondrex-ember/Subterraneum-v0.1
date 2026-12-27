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

test('atmosphere preview cycle wraps through all presets back to live and resolves every preview preset', () => {
  let cur = ATMOSPHERE_PRESET_ORDER[0];
  const seen = new Set<string>();
  for (let i = 0; i < ATMOSPHERE_PRESET_ORDER.length; i++) {
    seen.add(cur);
    if (cur !== 'live') {
      const atmo = getPresetAtmosphere(cur);
      assert.equal(atmo.presetId, cur);
      assert.equal(atmo.source, 'preview');
    }
    cur = nextAtmospherePreset(cur);
  }
  assert.equal(cur, 'live');
  assert.equal(seen.size, ATMOSPHERE_PRESET_ORDER.length);
  assert.ok(seen.has('cloudy_night'));
  assert.ok(seen.has('cloudy_day'));
  assert.ok(seen.has('snowy_day'));
  assert.ok(seen.has('snowy_night'));
  assert.ok(seen.has('foggy_night'));
  assert.ok(seen.has('storm_day'));
});

test('cloudy_night preset represents overcast night with lit votive candles and zero precipitation', () => {
  const cloudyNight = getPresetAtmosphere('cloudy_night');
  assert.equal(cloudyNight.dayPhase, 'night');
  assert.equal(cloudyNight.weather, 'cloudy');
  assert.equal(cloudyNight.weatherLabel, 'Zataženo');
  assert.equal(cloudyNight.candlesLit, true);
  assert.equal(cloudyNight.rainIntensity, 0);
  assert.equal(cloudyNight.stormIntensity, 0);
});

test('all 24 dayPhase x weather combinations build valid atmosphere states', () => {
  const phaseHours = [
    { phase: 'dawn', hour: 6.25 },
    { phase: 'day', hour: 13.0 },
    { phase: 'dusk', hour: 18.5 },
    { phase: 'night', hour: 23.0 },
  ] as const;
  const weathers = ['clear', 'cloudy', 'fog', 'rain', 'snow', 'storm'] as const;

  for (const { phase, hour } of phaseHours) {
    for (const weather of weathers) {
      const atmo = buildAtmosphere({
        presetId: 'live',
        source: 'live',
        hour,
        weather,
        temperatureC: weather === 'snow' ? -2 : 10,
      });
      assert.equal(atmo.dayPhase, phase);
      assert.equal(atmo.weather, weather);
      assert.ok(atmo.weatherLabel.length > 0);
      assert.ok(atmo.everydayLabel.length > 0);
      assert.ok(atmo.canonicalLabel.length > 0);
      if (phase === 'night' || phase === 'dusk' || weather === 'storm') {
        assert.equal(atmo.candlesLit, true);
      }
    }
  }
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

import {olomoucClock,olomoucSolarElevation,refreshOlomoucClock} from './titleAtmosphere';
test('the monastery uses Prague clock including DST, regardless of browser time zone',()=>{
 const winter=new Date('2026-12-27T16:00:00Z'),summer=new Date('2026-06-27T16:00:00Z');
 assert.equal(olomoucClock(winter).hour,17);assert.equal(olomoucClock(summer).hour,18);
 assert.ok(olomoucSolarElevation(winter)<-5);
 assert.ok(olomoucSolarElevation(summer)>15);
 const linked=refreshOlomoucClock(getPresetAtmosphere('sunny_day'),winter,'?weather=rain&hour=9&temp=7');
 assert.equal(linked.hour,9);assert.equal(linked.weather,'rain');assert.equal(linked.source,'scriptorium');
 const next=refreshOlomoucClock(buildAtmosphere({source:'live',presetId:'live',hour:12,weather:'fog',temperatureC:3}),winter);
 assert.equal(next.hour,17);assert.equal(next.weather,'fog');assert.ok(next.solarElevation!<0);
});
