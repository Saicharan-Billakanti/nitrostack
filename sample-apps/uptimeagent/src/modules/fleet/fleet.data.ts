/**
 * Data access for the fleet monitoring module.
 *
 * Reads the synthetic dataset from ./data (project root, not src/) via
 * process.cwd(), mirroring the uploads/ pattern already used by
 * calculator.tools.ts. This works identically in `npm run dev` and in a
 * built/deployed server, since both run from the project root.
 */

import { readFileSync } from 'fs';
import path from 'path';
import type { Machine, SensorHistory, MaintenanceEntry, SensorName, SensorSpec } from './fleet.types.js';

/**
 * Baseline operating point, noise, degradation direction, and critical
 * threshold for each sensor. Must stay in sync with SENSOR_SPECS in
 * scripts/generate-data.mjs, which is what actually generated the dataset.
 */
export const SENSOR_SPECS: Record<SensorName, SensorSpec> = {
  temperature: { unit: 'degF', baselineMean: 640, baselineStd: 3, direction: 'increase', criticalThreshold: 700 },
  vibration: { unit: 'g', baselineMean: 0.2, baselineStd: 0.03, direction: 'increase', criticalThreshold: 1.0 },
  pressure: { unit: 'psi', baselineMean: 560, baselineStd: 4, direction: 'decrease', criticalThreshold: 500 },
  rotationalSpeed: { unit: 'rpm', baselineMean: 8400, baselineStd: 30, direction: 'decrease', criticalThreshold: 7500 }
};

let fleetCache: Machine[] | null = null;
let historyCache: SensorHistory | null = null;
let manualCache: MaintenanceEntry[] | null = null;

function dataPath(fileName: string): string {
  return path.join(process.cwd(), 'data', fileName);
}

export function loadFleet(): Machine[] {
  if (!fleetCache) {
    fleetCache = JSON.parse(readFileSync(dataPath('machine-fleet.json'), 'utf-8'));
  }
  return fleetCache!;
}

export function loadSensorHistory(): SensorHistory {
  if (!historyCache) {
    historyCache = JSON.parse(readFileSync(dataPath('sensor-history.json'), 'utf-8'));
  }
  return historyCache!;
}

export function loadMaintenanceManual(): MaintenanceEntry[] {
  if (!manualCache) {
    manualCache = JSON.parse(readFileSync(dataPath('maintenance-manual.json'), 'utf-8'));
  }
  return manualCache!;
}

export function getMachine(machineId: string): Machine | undefined {
  return loadFleet().find(m => m.id === machineId);
}

export function getMachineHistory(machineId: string) {
  return loadSensorHistory()[machineId];
}

export function getManualEntryForSensor(sensor: SensorName): MaintenanceEntry | undefined {
  return loadMaintenanceManual().find(entry => entry.triggerSensor === sensor);
}
