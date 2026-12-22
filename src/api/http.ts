import axios, { type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios';
import { mockServer } from '@/api/mockServer';
import type {
  CommandAction,
  CommandLog,
  DashboardOverview,
  DecodedCanResult,
  Geofence,
  GeofenceAlert,
  Vehicle,
} from '@/types/iot';

const REAL_API_BASE_URL = import.meta.env.VITE_API_BASE_URL as string | undefined;

export const isMockMode = !REAL_API_BASE_URL;

/**
 * Custom Axios adapter that simulates realistic REST API round-trip latency (120–260ms)
 * against our in-browser persistent state engine.
 * Set VITE_API_BASE_URL in .env to switch seamlessly to a real Java Spring Boot backend!
 */
const mockAdapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
  const latency = 120 + Math.floor(Math.random() * 140);
  await new Promise((resolve) => setTimeout(resolve, latency));

  const res = mockServer.handle(config.method || 'GET', config.url || '', config.data);

  return {
    data: res.data,
    status: res.status,
    statusText: res.status === 200 ? 'OK' : 'ERROR',
    headers: {
      'content-type': 'application/json',
      'x-voltfleet-mode': 'simulated-api',
      'x-latency-ms': String(latency),
    },
    config,
  };
};

export const http = axios.create({
  baseURL: REAL_API_BASE_URL || '',
  timeout: 15000,
  adapter: isMockMode ? mockAdapter : undefined,
});

// Request interceptor (mirrors production API signing header pattern)
http.interceptors.request.use((config) => {
  const ts = Date.now().toString();
  config.headers['x-api-timestamp'] = ts;
  config.headers['x-client-platform'] = 'voltfleet-web-v3';
  return config;
});

interface ApiEnvelope<T> {
  ok: boolean;
  data: T;
  message?: string;
}

export const fleetApi = {
  async getOverview(): Promise<DashboardOverview> {
    const res = await http.get<ApiEnvelope<DashboardOverview>>('/api/fleet/overview');
    return res.data.data;
  },
  async getVehicles(): Promise<Vehicle[]> {
    const res = await http.get<ApiEnvelope<Vehicle[]>>('/api/vehicles');
    return res.data.data;
  },
  async getGeofences(): Promise<{ geofences: Geofence[]; alerts: GeofenceAlert[] }> {
    const res = await http.get<ApiEnvelope<{ geofences: Geofence[]; alerts: GeofenceAlert[] }>>(
      '/api/geofences'
    );
    return res.data.data;
  },
  async createGeofence(payload: {
    name: string;
    type: Geofence['type'];
    lat: number;
    lng: number;
    radiusM: number;
  }): Promise<Geofence> {
    const res = await http.post<ApiEnvelope<Geofence>>('/api/geofences', payload);
    return res.data.data;
  },
  async deleteGeofence(id: string): Promise<void> {
    await http.delete(`/api/geofences/${id}`);
  },
  async getCommandLogs(): Promise<CommandLog[]> {
    const res = await http.get<ApiEnvelope<CommandLog[]>>('/api/commands');
    return res.data.data;
  },
  async sendCommand(
    vehicleId: string,
    action: CommandAction
  ): Promise<{ log: CommandLog; vehicle: Vehicle }> {
    const res = await http.post<ApiEnvelope<{ log: CommandLog; vehicle: Vehicle }>>(
      '/api/commands/send',
      { vehicleId, action }
    );
    return res.data.data;
  },
  async decodeCanPacket(hex: string): Promise<DecodedCanResult> {
    const res = await http.post<ApiEnvelope<DecodedCanResult>>('/api/protocol/decode', { hex });
    return res.data.data;
  },
  async resetDemo(): Promise<void> {
    await http.post('/api/demo/reset');
  },
};
