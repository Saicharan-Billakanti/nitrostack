// Generates synthetic NASA C-MAPSS-style turbofan sensor data for UptimeAgent.
// Deterministic (seeded PRNG) so the output JSON is reproducible on re-run.
//
// Usage: node scripts/generate-data.mjs

import { writeFileSync, mkdirSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, '..', 'data');
mkdirSync(dataDir, { recursive: true });

// --- Seeded PRNG (mulberry32) so results are reproducible across runs ---
function mulberry32(seed) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(42);
const randRange = (min, max) => min + rng() * (max - min);
const randGauss = (mean, std) => {
  // Box-Muller
  const u1 = Math.max(rng(), 1e-9);
  const u2 = rng();
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return mean + z * std;
};

const ENGINE_TYPES = [
  'Turbofan Engine - CF-Series Analog',
  'Turbofan Engine - GE9X-Class Analog',
  'Turbofan Engine - Trent-Class Analog'
];

// Baseline (healthy) operating point and noise for each sensor, plus the
// direction that indicates degradation and the critical threshold used
// by the failure-prediction model.
export const SENSOR_SPECS = {
  temperature: { unit: 'degF', baselineMean: 640, baselineStd: 3, direction: 'increase', criticalThreshold: 700 },
  vibration: { unit: 'g', baselineMean: 0.2, baselineStd: 0.03, direction: 'increase', criticalThreshold: 1.0 },
  pressure: { unit: 'psi', baselineMean: 560, baselineStd: 4, direction: 'decrease', criticalThreshold: 500 },
  rotationalSpeed: { unit: 'rpm', baselineMean: 8400, baselineStd: 30, direction: 'decrease', criticalThreshold: 7500 }
};

const TODAY = new Date('2026-07-25T00:00:00Z');

function generateEngineHistory(cycles, degrading) {
  // Degradation kicks in after ~65% of the run, ramping non-linearly toward
  // the critical threshold on the final cycle (only for degrading engines).
  const onsetCycle = Math.floor(cycles * 0.65);

  const byCycle = new Map();
  for (let cycle = 1; cycle <= cycles; cycle++) {
    byCycle.set(cycle, {
      cycle,
      timestamp: new Date(TODAY.getTime() - (cycles - cycle) * 86400000).toISOString()
    });
  }
  for (const [sensor, spec] of Object.entries(SENSOR_SPECS)) {
    for (let cycle = 1; cycle <= cycles; cycle++) {
      let value = randGauss(spec.baselineMean, spec.baselineStd);
      if (degrading && cycle > onsetCycle) {
        const progress = (cycle - onsetCycle) / (cycles - onsetCycle);
        const ramp = Math.pow(progress, 1.8);
        const totalShift = (spec.criticalThreshold - spec.baselineMean) * 1.05;
        value += totalShift * ramp;
      }
      byCycle.get(cycle)[sensor] = Math.round(value * 100) / 100;
    }
  }

  return Array.from(byCycle.values());
}

const NUM_ENGINES = 15;
const DEGRADING_IDS = new Set(['engine-03', 'engine-07', 'engine-11', 'engine-14']);

const fleet = [];
const sensorHistory = {};

for (let i = 1; i <= NUM_ENGINES; i++) {
  const id = `engine-${String(i).padStart(2, '0')}`;
  const degrading = DEGRADING_IDS.has(id);
  const cycles = Math.floor(randRange(160, 260));
  const installDaysAgo = Math.floor(randRange(180, 1800));

  const history = generateEngineHistory(cycles, degrading);
  sensorHistory[id] = history;

  let status = 'operational';
  if (degrading) {
    const last = history[history.length - 1];
    const criticalHits = Object.entries(SENSOR_SPECS).filter(([sensor, spec]) => {
      return spec.direction === 'increase'
        ? last[sensor] >= spec.criticalThreshold * 0.9
        : last[sensor] <= spec.criticalThreshold * 1.1;
    }).length;
    status = criticalHits >= 2 ? 'critical' : 'degraded';
  }

  fleet.push({
    id,
    name: `Engine ${i}`,
    type: ENGINE_TYPES[i % ENGINE_TYPES.length],
    installDate: new Date(TODAY.getTime() - installDaysAgo * 86400000).toISOString().slice(0, 10),
    status,
    totalCyclesLogged: cycles
  });
}

const maintenanceManual = [
  {
    faultType: 'overheating',
    triggerSensor: 'temperature',
    description: 'Elevated turbine/engine temperature indicating cooling system degradation or combustion inefficiency.',
    severityGuidance: {
      low: 'Log observation; re-check within 30 days.',
      moderate: 'Schedule cooling system and thermocouple inspection within 7 days.',
      high: 'Immediate shutdown recommended; inspect cooling passages, seals, and combustor for damage.'
    },
    recommendedAction: 'Inspect and service cooling system; check thermocouples and combustor liner for wear.',
    estimatedRepairHours: 8
  },
  {
    faultType: 'abnormal_vibration',
    triggerSensor: 'vibration',
    description: 'Vibration levels above baseline, typically caused by bearing wear, shaft imbalance, or blade damage.',
    severityGuidance: {
      low: 'Log observation; re-check within 30 days.',
      moderate: 'Schedule bearing and shaft alignment inspection within 7 days.',
      high: 'Immediate shutdown recommended; inspect bearings, shaft alignment, and blades for damage.'
    },
    recommendedAction: 'Inspect and replace worn bearings; verify shaft alignment and blade balance.',
    estimatedRepairHours: 10
  },
  {
    faultType: 'pressure_loss',
    triggerSensor: 'pressure',
    description: 'Falling discharge pressure indicating compressor seal leakage or blade fouling/erosion.',
    severityGuidance: {
      low: 'Log observation; re-check within 30 days.',
      moderate: 'Schedule seal and compressor inspection within 7 days.',
      high: 'Immediate shutdown recommended; inspect seals and compressor stages for leakage or erosion.'
    },
    recommendedAction: 'Replace worn seals; clean or repair compressor blades.',
    estimatedRepairHours: 12
  },
  {
    faultType: 'speed_instability',
    triggerSensor: 'rotationalSpeed',
    description: 'Declining or unstable rotational speed indicating drive-train or fuel control degradation.',
    severityGuidance: {
      low: 'Log observation; re-check within 30 days.',
      moderate: 'Schedule drive-train and fuel control inspection within 7 days.',
      high: 'Immediate shutdown recommended; inspect drive-train, governor, and fuel control unit.'
    },
    recommendedAction: 'Inspect drive-train and fuel control unit; recalibrate governor.',
    estimatedRepairHours: 9
  }
];

writeFileSync(path.join(dataDir, 'machine-fleet.json'), JSON.stringify(fleet, null, 2));
writeFileSync(path.join(dataDir, 'sensor-history.json'), JSON.stringify(sensorHistory, null, 2));
writeFileSync(path.join(dataDir, 'maintenance-manual.json'), JSON.stringify(maintenanceManual, null, 2));

console.log(`Generated ${fleet.length} machines.`);
console.log(`Degrading: ${[...DEGRADING_IDS].join(', ')}`);
console.log(`Healthy: ${fleet.filter(m => !DEGRADING_IDS.has(m.id)).map(m => m.id).join(', ')}`);
console.log(`Written to ${dataDir}`);
