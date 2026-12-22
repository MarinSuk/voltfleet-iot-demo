export type VehicleStatus = 'riding' | 'parked' | 'charging' | 'offline';

export interface BmsTelemetry {
  soc: number; // %
  soh: number; // %
  voltage: number; // V
  current: number; // A (+ charging, - discharging)
  mosTemp: number; // °C
  cycleCount: number;
  cellVoltagesMv: number[]; // 12 cells in mV
  cellDeltaMv: number;
}

export interface McuTelemetry {
  motorTemp: number; // °C
  controllerTemp: number; // °C
  wheelSpeedKmh: number;
  cadenceRpm: number;
  powerWatts: number;
  assistLevel: 'ECO' | 'TOUR' | 'SPORT' | 'TURBO';
  faultCode: string;
}

export interface TcuTelemetry {
  lat: number;
  lng: number;
  heading: number; // degrees 0-359
  altitudeM: number;
  satellites: number;
  signalStrength: number; // 0-31 CSQ
  odometerKm: number;
  rideNumber: number;
}

export interface Vehicle {
  id: string;
  terminalId: number; // 32-bit unsigned terminal ID
  vin: string;
  name: string;
  model: 'VF-Urban S1' | 'VF-Cargo Pro' | 'VF-GT Carbon' | 'VF-Commuter X';
  riderName: string;
  city: string;
  status: VehicleStatus;
  accOn: boolean;
  locked: boolean;
  headlightOn: boolean;
  firmwareVersion: string;
  lastHeartbeatAt: number;
  bms: BmsTelemetry;
  mcu: McuTelemetry;
  tcu: TcuTelemetry;
  recentPath: [number, number][];
}

export type GeofenceType = 'safe_zone' | 'restricted' | 'fleet_hub';

export interface Geofence {
  id: string;
  name: string;
  type: GeofenceType;
  lat: number;
  lng: number;
  radiusM: number;
  bufferM: number; // ±5m hysteresis buffer to prevent GPS drift false alarms
  active: boolean;
  createdAt: number;
}

export interface GeofenceAlert {
  id: string;
  vehicleId: string;
  vehicleName: string;
  geofenceName: string;
  event: 'ENTERED' | 'EXITED';
  distanceM: number;
  timestamp: number;
}

export type CommandAction =
  | 'POWER_ON'
  | 'POWER_OFF'
  | 'ARM_LOCK'
  | 'DISARM_UNLOCK'
  | 'FIND_VEHICLE'
  | 'HEADLIGHT_TOGGLE';

export interface CommandLog {
  id: string;
  vehicleId: string;
  vehicleName: string;
  terminalId: number;
  action: CommandAction;
  canIdHex: string;
  payloadHex: string;
  bccHex: string;
  qos: 1;
  mqttTopic: string;
  status: 'ACK_SUCCESS' | 'TIMEOUT' | 'REJECTED';
  latencyMs: number;
  message: string;
  timestamp: number;
}

export interface DashboardOverview {
  totalVehicles: number;
  onlineVehicles: number;
  ridingVehicles: number;
  chargingVehicles: number;
  avgSoc: number;
  totalMileageTodayKm: number;
  commands24h: number;
  commandSuccessRate: number;
  activeAlerts: number;
  dailyMileageTrend: { day: string; km: number; rides: number }[];
  socDistribution: { bucket: string; count: number }[];
  modelBreakdown: { model: string; count: number }[];
}

export interface DecodedField {
  label: string;
  rawHex: string;
  value: string;
  note: string;
}

export interface DecodedCanResult {
  valid: boolean;
  error?: string;
  frameHeader: {
    magic: string;
    version: string;
    command: string;
    payloadBytes: number;
    terminalId: number;
    timestampUnix: number;
    timestampIso: string;
    validity: number;
    rideNumber: number;
    bccExpected: string;
    bccActual: string;
    bccValid: boolean;
    tailByte: string;
  };
  canFrames: {
    canId: string;
    unit: string;
    description: string;
    rawDataHex: string;
    fields: DecodedField[];
  }[];
}

export interface OtaChunkItem {
  index: number;
  offset: number;
  payloadLength: number;
  frameLength: number;
  chunkCrc16Hex: string;
  frameXorHex: string;
  previewHex: string;
}

export interface OtaPackageResult {
  firmwareName: string;
  targetUnit: string;
  totalBytes: number;
  chunkSize: number;
  totalChunks: number;
  fullFileCrc16Hex: string;
  chunks: OtaChunkItem[];
}
