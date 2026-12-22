import type {
  CommandAction,
  CommandLog,
  DashboardOverview,
  Geofence,
  GeofenceAlert,
  Vehicle,
} from '@/types/iot';
import {
  buildRemoteCommandFrame,
  decodeTelemetryPacket,
  haversineDistanceMeters,
} from '@/utils/protocol';

const STORAGE_KEY = 'voltfleet_iot_demo_state_v1';

interface MockDbState {
  vehicles: Vehicle[];
  geofences: Geofence[];
  alerts: GeofenceAlert[];
  commandLogs: CommandLog[];
  fenceInsideMap: Record<string, boolean>; // `${vehicleId}::${geofenceId}` -> isInside
}

// Seed fleet around Amsterdam (classic Western European e-mobility capital!)
function createSeedState(): MockDbState {
  const now = Date.now();
  const baseVehicles: Vehicle[] = [
    {
      id: 'VF-1001',
      terminalId: 730000101,
      vin: 'VF2026EU000101',
      name: 'Urban S1 #101',
      model: 'VF-Urban S1',
      riderName: 'Lucas van Dijk',
      city: 'Amsterdam',
      status: 'riding',
      accOn: true,
      locked: false,
      headlightOn: true,
      firmwareVersion: 'v2.4.8-EU',
      lastHeartbeatAt: now - 2000,
      bms: {
        soc: 84,
        soh: 98,
        voltage: 53.4,
        current: -11.2,
        mosTemp: 31,
        cycleCount: 64,
        cellVoltagesMv: [4108, 4112, 4105, 4110, 4109, 4114, 4106, 4107, 4111, 4104, 4109, 4113],
        cellDeltaMv: 10,
      },
      mcu: {
        motorTemp: 42,
        controllerTemp: 38,
        wheelSpeedKmh: 24.6,
        cadenceRpm: 72,
        powerWatts: 598,
        assistLevel: 'SPORT',
        faultCode: 'OK',
      },
      tcu: {
        lat: 52.3702,
        lng: 4.8952,
        heading: 65,
        altitudeM: 4,
        satellites: 15,
        signalStrength: 28,
        odometerKm: 1428.6,
        rideNumber: 6735,
      },
      recentPath: [
        [52.3688, 4.8915],
        [52.3694, 4.8931],
        [52.3702, 4.8952],
      ],
    },
    {
      id: 'VF-1002',
      terminalId: 730000102,
      vin: 'VF2026EU000102',
      name: 'Cargo Pro #102',
      model: 'VF-Cargo Pro',
      riderName: 'Emma de Vries',
      city: 'Amsterdam',
      status: 'riding',
      accOn: true,
      locked: false,
      headlightOn: false,
      firmwareVersion: 'v2.4.8-EU',
      lastHeartbeatAt: now - 3000,
      bms: {
        soc: 62,
        soh: 96,
        voltage: 51.8,
        current: -14.8,
        mosTemp: 35,
        cycleCount: 118,
        cellVoltagesMv: [3984, 3988, 3980, 3985, 3982, 3991, 3987, 3983, 3986, 3979, 3984, 3989],
        cellDeltaMv: 12,
      },
      mcu: {
        motorTemp: 47,
        controllerTemp: 41,
        wheelSpeedKmh: 21.3,
        cadenceRpm: 65,
        powerWatts: 766,
        assistLevel: 'TURBO',
        faultCode: 'OK',
      },
      tcu: {
        lat: 52.3624,
        lng: 4.8838,
        heading: 135,
        altitudeM: 3,
        satellites: 14,
        signalStrength: 26,
        odometerKm: 2894.1,
        rideNumber: 9120,
      },
      recentPath: [
        [52.3642, 4.8812],
        [52.3631, 4.8825],
        [52.3624, 4.8838],
      ],
    },
    {
      id: 'VF-1003',
      terminalId: 730000103,
      vin: 'VF2026EU000103',
      name: 'GT Carbon #103',
      model: 'VF-GT Carbon',
      riderName: 'Noah Bakker',
      city: 'Amsterdam',
      status: 'riding',
      accOn: true,
      locked: false,
      headlightOn: true,
      firmwareVersion: 'v2.5.0-RC1',
      lastHeartbeatAt: now - 1500,
      bms: {
        soc: 91,
        soh: 99,
        voltage: 54.1,
        current: -8.6,
        mosTemp: 28,
        cycleCount: 22,
        cellVoltagesMv: [4160, 4162, 4159, 4161, 4163, 4160, 4158, 4162, 4161, 4160, 4163, 4159],
        cellDeltaMv: 5,
      },
      mcu: {
        motorTemp: 36,
        controllerTemp: 33,
        wheelSpeedKmh: 25.0,
        cadenceRpm: 80,
        powerWatts: 465,
        assistLevel: 'TOUR',
        faultCode: 'OK',
      },
      tcu: {
        lat: 52.3779,
        lng: 4.9001,
        heading: 210,
        altitudeM: 5,
        satellites: 16,
        signalStrength: 30,
        odometerKm: 534.2,
        rideNumber: 2109,
      },
      recentPath: [
        [52.3795, 4.9022],
        [52.3788, 4.9012],
        [52.3779, 4.9001],
      ],
    },
    {
      id: 'VF-1004',
      terminalId: 730000104,
      vin: 'VF2026EU000104',
      name: 'Commuter X #104',
      model: 'VF-Commuter X',
      riderName: 'Sophie Visser',
      city: 'Amsterdam',
      status: 'charging',
      accOn: false,
      locked: true,
      headlightOn: false,
      firmwareVersion: 'v2.4.8-EU',
      lastHeartbeatAt: now - 6000,
      bms: {
        soc: 48,
        soh: 95,
        voltage: 50.9,
        current: 4.2,
        mosTemp: 29,
        cycleCount: 151,
        cellVoltagesMv: [3912, 3918, 3915, 3914, 3920, 3913, 3917, 3911, 3919, 3915, 3916, 3912],
        cellDeltaMv: 9,
      },
      mcu: {
        motorTemp: 22,
        controllerTemp: 23,
        wheelSpeedKmh: 0,
        cadenceRpm: 0,
        powerWatts: 0,
        assistLevel: 'ECO',
        faultCode: 'OK',
      },
      tcu: {
        lat: 52.3589,
        lng: 4.9082,
        heading: 0,
        altitudeM: 2,
        satellites: 12,
        signalStrength: 24,
        odometerKm: 3210.4,
        rideNumber: 0,
      },
      recentPath: [[52.3589, 4.9082]],
    },
    {
      id: 'VF-1005',
      terminalId: 730000105,
      vin: 'VF2026EU000105',
      name: 'Urban S1 #105',
      model: 'VF-Urban S1',
      riderName: 'Liam Jansen',
      city: 'Amsterdam',
      status: 'parked',
      accOn: false,
      locked: true,
      headlightOn: false,
      firmwareVersion: 'v2.4.5-EU',
      lastHeartbeatAt: now - 12000,
      bms: {
        soc: 21,
        soh: 92,
        voltage: 47.6,
        current: 0.0,
        mosTemp: 20,
        cycleCount: 204,
        cellVoltagesMv: [3660, 3668, 3655, 3662, 3671, 3659, 3664, 3652, 3667, 3661, 3665, 3658],
        cellDeltaMv: 19,
      },
      mcu: {
        motorTemp: 19,
        controllerTemp: 20,
        wheelSpeedKmh: 0,
        cadenceRpm: 0,
        powerWatts: 0,
        assistLevel: 'ECO',
        faultCode: 'LOW_BATT_WARN',
      },
      tcu: {
        lat: 52.3742,
        lng: 4.8764,
        heading: 90,
        altitudeM: 3,
        satellites: 11,
        signalStrength: 22,
        odometerKm: 4120.8,
        rideNumber: 0,
      },
      recentPath: [[52.3742, 4.8764]],
    },
    {
      id: 'VF-1006',
      terminalId: 730000106,
      vin: 'VF2026EU000106',
      name: 'Cargo Pro #106',
      model: 'VF-Cargo Pro',
      riderName: 'Milan Smit',
      city: 'Amsterdam',
      status: 'riding',
      accOn: true,
      locked: false,
      headlightOn: true,
      firmwareVersion: 'v2.4.8-EU',
      lastHeartbeatAt: now - 1800,
      bms: {
        soc: 76,
        soh: 97,
        voltage: 52.8,
        current: -12.1,
        mosTemp: 33,
        cycleCount: 89,
        cellVoltagesMv: [4058, 4061, 4055, 4059, 4063, 4057, 4060, 4054, 4062, 4056, 4058, 4061],
        cellDeltaMv: 9,
      },
      mcu: {
        motorTemp: 44,
        controllerTemp: 39,
        wheelSpeedKmh: 19.8,
        cadenceRpm: 62,
        powerWatts: 639,
        assistLevel: 'SPORT',
        faultCode: 'OK',
      },
      tcu: {
        lat: 52.3665,
        lng: 4.9185,
        heading: 310,
        altitudeM: 3,
        satellites: 15,
        signalStrength: 29,
        odometerKm: 1955.3,
        rideNumber: 4481,
      },
      recentPath: [
        [52.3652, 4.9209],
        [52.3659, 4.9196],
        [52.3665, 4.9185],
      ],
    },
    {
      id: 'VF-1007',
      terminalId: 730000107,
      vin: 'VF2026EU000107',
      name: 'GT Carbon #107',
      model: 'VF-GT Carbon',
      riderName: 'Olivia Meijer',
      city: 'Amsterdam',
      status: 'offline',
      accOn: false,
      locked: true,
      headlightOn: false,
      firmwareVersion: 'v2.4.2-EU',
      lastHeartbeatAt: now - 420_000, // 7 minutes ago -> EMQX offline verified
      bms: {
        soc: 37,
        soh: 94,
        voltage: 49.3,
        current: 0,
        mosTemp: 17,
        cycleCount: 132,
        cellVoltagesMv: [3790, 3795, 3786, 3791, 3794, 3789, 3792, 3788, 3793, 3790, 3791, 3787],
        cellDeltaMv: 9,
      },
      mcu: {
        motorTemp: 17,
        controllerTemp: 17,
        wheelSpeedKmh: 0,
        cadenceRpm: 0,
        powerWatts: 0,
        assistLevel: 'ECO',
        faultCode: 'OFFLINE_GARAGE',
      },
      tcu: {
        lat: 52.3821,
        lng: 4.8891,
        heading: 180,
        altitudeM: 2,
        satellites: 0,
        signalStrength: 0,
        odometerKm: 2309.0,
        rideNumber: 0,
      },
      recentPath: [[52.3821, 4.8891]],
    },
    {
      id: 'VF-1008',
      terminalId: 730000108,
      vin: 'VF2026EU000108',
      name: 'Commuter X #108',
      model: 'VF-Commuter X',
      riderName: 'Daan Mulder',
      city: 'Amsterdam',
      status: 'riding',
      accOn: true,
      locked: false,
      headlightOn: false,
      firmwareVersion: 'v2.5.0-RC1',
      lastHeartbeatAt: now - 2200,
      bms: {
        soc: 55,
        soh: 97,
        voltage: 51.1,
        current: -9.8,
        mosTemp: 30,
        cycleCount: 77,
        cellVoltagesMv: [3930, 3934, 3928, 3931, 3935, 3929, 3932, 3927, 3933, 3930, 3931, 3934],
        cellDeltaMv: 8,
      },
      mcu: {
        motorTemp: 39,
        controllerTemp: 35,
        wheelSpeedKmh: 22.4,
        cadenceRpm: 70,
        powerWatts: 501,
        assistLevel: 'TOUR',
        faultCode: 'OK',
      },
      tcu: {
        lat: 52.3551,
        lng: 4.8924,
        heading: 20,
        altitudeM: 4,
        satellites: 13,
        signalStrength: 27,
        odometerKm: 1640.5,
        rideNumber: 5542,
      },
      recentPath: [
        [52.3534, 4.8915],
        [52.3543, 4.8920],
        [52.3551, 4.8924],
      ],
    },
  ];

  const geofences: Geofence[] = [
    {
      id: 'GF-01',
      name: 'Centraal Fleet Hub',
      type: 'fleet_hub',
      lat: 52.3782,
      lng: 4.9005,
      radiusM: 450,
      bufferM: 5,
      active: true,
      createdAt: now - 86400_000 * 5,
    },
    {
      id: 'GF-02',
      name: 'Canal Ring Safe Zone',
      type: 'safe_zone',
      lat: 52.3695,
      lng: 4.8942,
      radiusM: 650,
      bufferM: 5,
      active: true,
      createdAt: now - 86400_000 * 3,
    },
    {
      id: 'GF-03',
      name: 'Port Restricted Area',
      type: 'restricted',
      lat: 52.3828,
      lng: 4.8882,
      radiusM: 380,
      bufferM: 5,
      active: true,
      createdAt: now - 86400_000 * 2,
    },
  ];

  const sampleFrame = buildRemoteCommandFrame(730000101, 'POWER_ON', now - 180_000);
  const sampleFrame2 = buildRemoteCommandFrame(730000105, 'ARM_LOCK', now - 600_000);

  const commandLogs: CommandLog[] = [
    {
      id: 'CMD-9001',
      vehicleId: 'VF-1001',
      vehicleName: 'Urban S1 #101',
      terminalId: 730000101,
      action: 'POWER_ON',
      canIdHex: sampleFrame.canIdHex,
      payloadHex: sampleFrame.hexSpaced,
      bccHex: sampleFrame.bccHex,
      qos: 1,
      mqttTopic: 'voltfleet/down/730000101',
      status: 'ACK_SUCCESS',
      latencyMs: 342,
      message: 'Vehicle ACC enabled — verified via uplink CAN ack frame',
      timestamp: now - 180_000,
    },
    {
      id: 'CMD-9000',
      vehicleId: 'VF-1005',
      vehicleName: 'Urban S1 #105',
      terminalId: 730000105,
      action: 'ARM_LOCK',
      canIdHex: sampleFrame2.canIdHex,
      payloadHex: sampleFrame2.hexSpaced,
      bccHex: sampleFrame2.bccHex,
      qos: 1,
      mqttTopic: 'voltfleet/down/730000105',
      status: 'ACK_SUCCESS',
      latencyMs: 418,
      message: 'Anti-theft lock armed successfully',
      timestamp: now - 600_000,
    },
  ];

  const alerts: GeofenceAlert[] = [
    {
      id: 'ALT-101',
      vehicleId: 'VF-1003',
      vehicleName: 'GT Carbon #103',
      geofenceName: 'Centraal Fleet Hub',
      event: 'ENTERED',
      distanceM: 128,
      timestamp: now - 240_000,
    },
    {
      id: 'ALT-100',
      vehicleId: 'VF-1001',
      vehicleName: 'Urban S1 #101',
      geofenceName: 'Canal Ring Safe Zone',
      event: 'ENTERED',
      distanceM: 105,
      timestamp: now - 490_000,
    },
  ];

  const fenceInsideMap: Record<string, boolean> = {};
  for (const v of baseVehicles) {
    for (const gf of geofences) {
      const dist = haversineDistanceMeters(v.tcu.lat, v.tcu.lng, gf.lat, gf.lng);
      fenceInsideMap[`${v.id}::${gf.id}`] = dist < gf.radiusM;
    }
  }

  return {
    vehicles: baseVehicles,
    geofences,
    alerts,
    commandLogs,
    fenceInsideMap,
  };
}

class InBrowserMockServer {
  private state: MockDbState;
  private tickTimer: number | null = null;

  constructor() {
    this.state = this.loadState();
    this.startSimulationLoop();
  }

  private loadState(): MockDbState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as MockDbState;
        if (parsed && Array.isArray(parsed.vehicles) && parsed.vehicles.length > 0) {
          return parsed;
        }
      }
    } catch {
      // Ignore corrupt localStorage
    }
    const seed = createSeedState();
    this.saveState(seed);
    return seed;
  }

  private saveState(next = this.state): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }

  /**
   * Simulates live 4G IoT telemetry frames arriving every 2.5 seconds.
   */
  private startSimulationLoop(): void {
    if (this.tickTimer !== null || typeof window === 'undefined') return;
    this.tickTimer = window.setInterval(() => {
      const now = Date.now();
      for (const v of this.state.vehicles) {
        if (v.status === 'riding') {
          // Move vehicle smoothly along heading with slight turns
          v.tcu.heading = (v.tcu.heading + (Math.random() * 18 - 9) + 360) % 360;
          const rad = (v.tcu.heading * Math.PI) / 180;
          const stepDeg = 0.00028 + Math.random() * 0.00018;
          let nextLat = v.tcu.lat + Math.cos(rad) * stepDeg;
          let nextLng = v.tcu.lng + Math.sin(rad) * stepDeg * 1.45;

          // Keep vehicles gently inside Amsterdam metropolitan bounding box
          if (nextLat < 52.345 || nextLat > 52.388) {
            v.tcu.heading = (180 - v.tcu.heading + 360) % 360;
            nextLat = Math.min(52.388, Math.max(52.345, nextLat));
          }
          if (nextLng < 4.865 || nextLng > 4.932) {
            v.tcu.heading = (360 - v.tcu.heading) % 360;
            nextLng = Math.min(4.932, Math.max(4.865, nextLng));
          }

          v.tcu.lat = Number(nextLat.toFixed(6));
          v.tcu.lng = Number(nextLng.toFixed(6));
          v.tcu.odometerKm = Number((v.tcu.odometerKm + 0.02).toFixed(2));
          v.recentPath.push([v.tcu.lat, v.tcu.lng]);
          if (v.recentPath.length > 24) v.recentPath.shift();

          v.mcu.wheelSpeedKmh = Number(
            Math.max(12, Math.min(25, v.mcu.wheelSpeedKmh + (Math.random() * 3 - 1.5))).toFixed(1)
          );
          v.mcu.cadenceRpm = Math.max(52, Math.min(88, Math.round(v.mcu.cadenceRpm + (Math.random() * 6 - 3))));
          v.bms.current = Number(
            Math.max(-16, Math.min(-6, v.bms.current + (Math.random() * 1.4 - 0.7))).toFixed(1)
          );
          v.mcu.powerWatts = Math.round(Math.abs(v.bms.voltage * v.bms.current));
          if (Math.random() < 0.08 && v.bms.soc > 12) {
            v.bms.soc -= 1;
            v.bms.voltage = Number((46.5 + (v.bms.soc / 100) * 8.1).toFixed(1));
          }
          v.lastHeartbeatAt = now;
          this.evaluateGeofences(v, now);
        } else if (v.status === 'charging') {
          v.lastHeartbeatAt = now;
          if (Math.random() < 0.15 && v.bms.soc < 100) {
            v.bms.soc += 1;
            v.bms.voltage = Number((46.5 + (v.bms.soc / 100) * 8.1).toFixed(1));
          }
        } else if (v.status === 'parked') {
          v.lastHeartbeatAt = now;
        }
      }
      this.saveState();
    }, 2500);
  }

  /**
   * Hysteresis-buffered geofence check (±5m buffer prevents GPS drift storms).
   */
  private evaluateGeofences(v: Vehicle, now: number): void {
    for (const gf of this.state.geofences) {
      if (!gf.active) continue;
      const key = `${v.id}::${gf.id}`;
      const wasInside = Boolean(this.state.fenceInsideMap[key]);
      const dist = Math.round(haversineDistanceMeters(v.tcu.lat, v.tcu.lng, gf.lat, gf.lng));

      if (!wasInside && dist < gf.radiusM - gf.bufferM) {
        this.state.fenceInsideMap[key] = true;
        this.state.alerts.unshift({
          id: `ALT-${now.toString().slice(-5)}`,
          vehicleId: v.id,
          vehicleName: v.name,
          geofenceName: gf.name,
          event: 'ENTERED',
          distanceM: dist,
          timestamp: now,
        });
        this.state.alerts = this.state.alerts.slice(0, 30);
      } else if (wasInside && dist > gf.radiusM + gf.bufferM) {
        this.state.fenceInsideMap[key] = false;
        this.state.alerts.unshift({
          id: `ALT-${now.toString().slice(-5)}`,
          vehicleId: v.id,
          vehicleName: v.name,
          geofenceName: gf.name,
          event: 'EXITED',
          distanceM: dist,
          timestamp: now,
        });
        this.state.alerts = this.state.alerts.slice(0, 30);
      }
    }
  }

  public handle(method: string, url: string, rawBody?: unknown): { status: number; data: unknown } {
    const cleanMethod = method.toUpperCase();
    const cleanUrl = url.split('?')[0];
    const body = typeof rawBody === 'string' ? JSON.parse(rawBody) : (rawBody as Record<string, unknown> | undefined);

    if (cleanMethod === 'GET' && cleanUrl === '/api/fleet/overview') {
      return { status: 200, data: { ok: true, data: this.getOverview() } };
    }

    if (cleanMethod === 'GET' && cleanUrl === '/api/vehicles') {
      return { status: 200, data: { ok: true, data: structuredClone(this.state.vehicles) } };
    }

    if (cleanMethod === 'GET' && cleanUrl === '/api/geofences') {
      return {
        status: 200,
        data: {
          ok: true,
          data: {
            geofences: structuredClone(this.state.geofences),
            alerts: structuredClone(this.state.alerts),
          },
        },
      };
    }

    if (cleanMethod === 'POST' && cleanUrl === '/api/geofences' && body) {
      const gf: Geofence = {
        id: `GF-${Math.floor(10 + Math.random() * 89)}`,
        name: String(body.name || 'Custom Zone'),
        type: (body.type as Geofence['type']) || 'safe_zone',
        lat: Number(body.lat),
        lng: Number(body.lng),
        radiusM: Math.max(100, Math.min(3000, Number(body.radiusM || 400))),
        bufferM: 5,
        active: true,
        createdAt: Date.now(),
      };
      this.state.geofences.unshift(gf);
      for (const v of this.state.vehicles) {
        const dist = haversineDistanceMeters(v.tcu.lat, v.tcu.lng, gf.lat, gf.lng);
        this.state.fenceInsideMap[`${v.id}::${gf.id}`] = dist < gf.radiusM;
      }
      this.saveState();
      return { status: 200, data: { ok: true, data: gf } };
    }

    if (cleanMethod === 'DELETE' && cleanUrl.startsWith('/api/geofences/')) {
      const id = cleanUrl.replace('/api/geofences/', '');
      this.state.geofences = this.state.geofences.filter((g) => g.id !== id);
      this.saveState();
      return { status: 200, data: { ok: true, data: { deletedId: id } } };
    }

    if (cleanMethod === 'GET' && cleanUrl === '/api/commands') {
      return { status: 200, data: { ok: true, data: structuredClone(this.state.commandLogs) } };
    }

    if (cleanMethod === 'POST' && cleanUrl === '/api/commands/send' && body) {
      const vehicleId = String(body.vehicleId || '');
      const action = body.action as CommandAction;
      const v = this.state.vehicles.find((item) => item.id === vehicleId);
      if (!v) {
        return { status: 404, data: { ok: false, message: 'Vehicle not found' } };
      }

      const now = Date.now();
      const targetHeadlight = !v.headlightOn;
      const frame = buildRemoteCommandFrame(v.terminalId, action, now, targetHeadlight);

      let status: CommandLog['status'] = 'ACK_SUCCESS';
      let message = 'Executed on vehicle CAN bus — ACK received';
      let latencyMs = Math.round(240 + Math.random() * 320);

      if (v.status === 'offline') {
        status = 'TIMEOUT';
        latencyMs = 5000;
        message = 'EMQX client disconnected — Redis ACK poll timed out after 5,000ms';
      } else if (action === 'ARM_LOCK' && v.accOn) {
        status = 'REJECTED';
        latencyMs = 95;
        message = 'Guard rejected: Please power OFF vehicle (ACC=0) before arming lock';
      } else {
        switch (action) {
          case 'POWER_ON':
            v.accOn = true;
            v.locked = false;
            v.status = 'riding';
            v.mcu.wheelSpeedKmh = 18.5;
            v.tcu.rideNumber = v.tcu.rideNumber || Math.floor(1000 + Math.random() * 8999);
            message = 'ACC ON (0x01) — Vehicle powered on & telemetry streaming';
            break;
          case 'POWER_OFF':
            v.accOn = false;
            v.status = 'parked';
            v.mcu.wheelSpeedKmh = 0;
            v.mcu.cadenceRpm = 0;
            v.mcu.powerWatts = 0;
            v.bms.current = 0;
            v.tcu.rideNumber = 0;
            message = 'ACC OFF (0x02) — Vehicle powered down & trip settled';
            break;
          case 'ARM_LOCK':
            v.locked = true;
            message = 'ARM LOCK (0x03) — Immobilizer & vibration alarm active';
            break;
          case 'DISARM_UNLOCK':
            v.locked = false;
            message = 'DISARM UNLOCK (0x04) — Vehicle unlocked';
            break;
          case 'FIND_VEHICLE':
            message = 'FIND VEHICLE (0x05) — Horn & turn signals triggered for 5s';
            break;
          case 'HEADLIGHT_TOGGLE':
            v.headlightOn = targetHeadlight;
            message = `ECU LIGHT CTRL — Headlight switched ${targetHeadlight ? 'ON' : 'OFF'}`;
            break;
        }
        v.lastHeartbeatAt = now;
      }

      const log: CommandLog = {
        id: `CMD-${now.toString().slice(-5)}`,
        vehicleId: v.id,
        vehicleName: v.name,
        terminalId: v.terminalId,
        action,
        canIdHex: frame.canIdHex,
        payloadHex: frame.hexSpaced,
        bccHex: frame.bccHex,
        qos: 1,
        mqttTopic: `voltfleet/down/${v.terminalId}`,
        status,
        latencyMs,
        message,
        timestamp: now,
      };
      this.state.commandLogs.unshift(log);
      this.state.commandLogs = this.state.commandLogs.slice(0, 40);
      this.saveState();
      return { status: 200, data: { ok: true, data: { log, vehicle: structuredClone(v) } } };
    }

    if (cleanMethod === 'POST' && cleanUrl === '/api/protocol/decode' && body) {
      const result = decodeTelemetryPacket(String(body.hex || ''));
      return { status: 200, data: { ok: true, data: result } };
    }

    if (cleanMethod === 'POST' && cleanUrl === '/api/demo/reset') {
      this.state = createSeedState();
      this.saveState();
      return { status: 200, data: { ok: true, data: { reset: true } } };
    }

    return { status: 404, data: { ok: false, message: `Route ${cleanMethod} ${cleanUrl} not found` } };
  }

  private getOverview(): DashboardOverview {
    const vehicles = this.state.vehicles;
    const online = vehicles.filter((v) => v.status !== 'offline');
    const riding = vehicles.filter((v) => v.status === 'riding');
    const charging = vehicles.filter((v) => v.status === 'charging');
    const avgSoc = Math.round(vehicles.reduce((sum, v) => sum + v.bms.soc, 0) / vehicles.length);
    const ackCount = this.state.commandLogs.filter((c) => c.status === 'ACK_SUCCESS').length;
    const totalCmd = this.state.commandLogs.length;

    const buckets = [
      { bucket: '0–25%', count: vehicles.filter((v) => v.bms.soc <= 25).length },
      { bucket: '26–50%', count: vehicles.filter((v) => v.bms.soc > 25 && v.bms.soc <= 50).length },
      { bucket: '51–75%', count: vehicles.filter((v) => v.bms.soc > 50 && v.bms.soc <= 75).length },
      { bucket: '76–100%', count: vehicles.filter((v) => v.bms.soc > 75).length },
    ];

    const modelCounts = new Map<string, number>();
    for (const v of vehicles) {
      modelCounts.set(v.model, (modelCounts.get(v.model) || 0) + 1);
    }

    return {
      totalVehicles: vehicles.length,
      onlineVehicles: online.length,
      ridingVehicles: riding.length,
      chargingVehicles: charging.length,
      avgSoc,
      totalMileageTodayKm: Number(
        (248.4 + riding.reduce((s, v) => s + (v.tcu.odometerKm % 15), 0)).toFixed(1)
      ),
      commands24h: 142 + totalCmd,
      commandSuccessRate: totalCmd > 0 ? Number(((ackCount / totalCmd) * 100).toFixed(1)) : 98.4,
      activeAlerts: this.state.alerts.length,
      dailyMileageTrend: [
        { day: 'Mon', km: 214, rides: 58 },
        { day: 'Tue', km: 268, rides: 71 },
        { day: 'Wed', km: 245, rides: 66 },
        { day: 'Thu', km: 312, rides: 84 },
        { day: 'Fri', km: 356, rides: 95 },
        { day: 'Sat', km: 418, rides: 112 },
        { day: 'Today', km: 294, rides: 79 },
      ],
      socDistribution: buckets,
      modelBreakdown: Array.from(modelCounts.entries()).map(([model, count]) => ({ model, count })),
    };
  }
}

export const mockServer = new InBrowserMockServer();
