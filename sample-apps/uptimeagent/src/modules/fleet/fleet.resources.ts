import { ResourceDecorator as Resource, ExecutionContext } from '@nitrostack/core';
import { loadFleet, loadSensorHistory, loadMaintenanceManual } from './fleet.data.js';

export class FleetResources {
  @Resource({
    uri: 'fleet://machines',
    name: 'Machine Fleet',
    description: 'List of all monitored machines with id, name, type, install date, and current status.',
    mimeType: 'application/json',
    examples: {
      response: {
        machines: [
          { id: 'engine-03', name: 'Engine 3', type: 'Turbofan Engine - CF-Series Analog', installDate: '2023-02-14', status: 'degraded', totalCyclesLogged: 187 }
        ]
      }
    }
  })
  async getMachineFleet(uri: string, ctx: ExecutionContext) {
    ctx.logger.info('Fetching machine fleet');
    const machines = loadFleet();

    return {
      contents: [{
        uri,
        mimeType: 'application/json',
        text: JSON.stringify({ machines }, null, 2)
      }]
    };
  }

  @Resource({
    uri: 'fleet://sensor-history',
    name: 'Sensor History',
    description: 'Cycle-by-cycle sensor readings (temperature, vibration, pressure, rotationalSpeed) for every machine in the fleet, keyed by machine id.',
    mimeType: 'application/json',
    examples: {
      response: {
        'engine-01': [{ cycle: 1, timestamp: '2025-12-18T00:00:00.000Z', temperature: 639.18, vibration: 0.18, pressure: 568.95, rotationalSpeed: 8390.27 }]
      }
    }
  })
  async getSensorHistory(uri: string, ctx: ExecutionContext) {
    ctx.logger.info('Fetching sensor history for all machines');
    const history = loadSensorHistory();

    return {
      contents: [{
        uri,
        mimeType: 'application/json',
        text: JSON.stringify(history, null, 2)
      }]
    };
  }

  @Resource({
    uri: 'fleet://maintenance-manual',
    name: 'Maintenance Manual',
    description: 'Maps fault/anomaly types (per triggering sensor) to severity guidance and recommended repair actions.',
    mimeType: 'application/json',
    examples: {
      response: {
        entries: [
          { faultType: 'abnormal_vibration', triggerSensor: 'vibration', recommendedAction: 'Inspect and replace worn bearings; verify shaft alignment and blade balance.' }
        ]
      }
    }
  })
  async getMaintenanceManual(uri: string, ctx: ExecutionContext) {
    ctx.logger.info('Fetching maintenance manual');
    const entries = loadMaintenanceManual();

    return {
      contents: [{
        uri,
        mimeType: 'application/json',
        text: JSON.stringify({ entries }, null, 2)
      }]
    };
  }
}
