import { isLegacyGoldGuard } from './golden-display.mjs';

// Only collapse duplicate registrations of the same Golden/GoldGuard script
// on the same configured timeframe. Preserve separate timeframes and all other scripts.
export function normalizeGoldenConfigs(configs, scripts) {
  const affected = new Set(scripts.filter(s => isLegacyGoldGuard(s) || (s.language === 'pine' && /GOLDEN_MOMENT_V3/.test(s.source || ''))).map(s => s.id));
  const indices = new Map();
  const result = [];
  for (const config of configs) {
    const key = JSON.stringify([config.kind, config.frame || '']);
    if (!affected.has(config.kind) || !indices.has(key)) {
      if (affected.has(config.kind)) indices.set(key, result.length);
      result.push(config);
    } else {
      const i = indices.get(key);
      if (!result[i].visible && config.visible) result[i] = config;
    }
  }
  return result.length === configs.length ? configs : result;
}

// Explicit Run reuses the existing chart instance; a paused instance may be
// enabled only when a slot is free. Running an already-active script is valid.
export function activateScriptConfig(configs, next, maxActive) {
  const matches = config => config.kind === next.kind && (config.frame || '') === (next.frame || '');
  const existing = configs.find(config => matches(config) && config.visible) || configs.find(matches);
  if (!existing?.visible && configs.filter(config => config.visible).length >= maxActive) {
    return { accepted: false, uid: '', configs };
  }
  if (!existing) return { accepted: true, uid: next.uid, configs: [...configs, next] };
  const updated = configs.filter(config => !matches(config) || config.uid === existing.uid)
    .map(config => config.uid === existing.uid ? { ...config, visible: true } : config);
  return { accepted: true, uid: existing.uid, configs: updated };
}
