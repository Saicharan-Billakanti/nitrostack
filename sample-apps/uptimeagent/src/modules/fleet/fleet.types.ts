/**
 * Shared type definitions for the fleet monitoring module.
 */

export type SensorName = 'temperature' | 'vibration' | 'pressure' | 'rotationalSpeed';

export type Severity = 'none' | 'low' | 'moderate' | 'high';

export type MachineStatus = 'operational' | 'degraded' | 'critical';

export interface Machine {
  id: string;
  name: string;
  type: string;
  installDate: string;
  status: MachineStatus;
  totalCyclesLogged: number;
}

export interface SensorReading {
  cycle: number;
  timestamp: string;
  temperature: number;
  vibration: number;
  pressure: number;
  rotationalSpeed: number;
}

export type SensorHistory = Record<string, SensorReading[]>;

export interface SensorSpec {
  unit: string;
  baselineMean: number;
  baselineStd: number;
  direction: 'increase' | 'decrease';
  criticalThreshold: number;
}

export interface MaintenanceEntry {
  faultType: string;
  triggerSensor: SensorName;
  description: string;
  severityGuidance: Record<'low' | 'moderate' | 'high', string>;
  recommendedAction: string;
  estimatedRepairHours: number;
}

export interface SensorTrigger {
  sensor: SensorName;
  unit: string;
  currentValue: number;
  baselineMean: number;
  baselineStd: number;
  zScore: number;
  severity: Severity;
}

export interface AnalysisResult {
  machineId: string;
  anomaly: boolean;
  severity: Severity;
  triggeredSensors: SensorTrigger[];
  summary: string;
}

export interface FailurePrediction {
  machineId: string;
  atRisk: boolean;
  remainingCycles: number | null;
  remainingDays: number | null;
  drivingSensor: SensorName | null;
  confidence: 'low' | 'medium' | 'high' | null;
  method: string;
  summary: string;
}
