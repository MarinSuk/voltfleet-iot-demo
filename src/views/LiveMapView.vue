<template>
  <div class="mx-auto grid h-full max-w-7xl grid-cols-1 gap-5 lg:grid-cols-12">
    <!-- Map Column -->
    <div class="flex flex-col gap-4 lg:col-span-8">
      <div
        class="relative h-[460px] overflow-hidden rounded-2xl border border-slate-800 bg-surface-900 lg:h-[600px]"
      >
        <div ref="mapRef" class="h-full w-full"></div>

        <!-- Floating Legend -->
        <div
          class="pointer-events-none absolute left-14 top-3 z-[400] flex flex-wrap items-center gap-2 rounded-xl border border-slate-800/90 bg-surface-950/90 px-3 py-2 text-[11px] backdrop-blur-md"
        >
          <span class="flex items-center gap-1.5 text-emerald-300">
            <span class="h-2.5 w-2.5 rounded-full bg-emerald-400"></span> Riding
          </span>
          <span class="flex items-center gap-1.5 text-cyan-300">
            <span class="h-2.5 w-2.5 rounded-full bg-cyan-400"></span> Charging
          </span>
          <span class="flex items-center gap-1.5 text-amber-300">
            <span class="h-2.5 w-2.5 rounded-full bg-amber-400"></span> Parked
          </span>
          <span class="flex items-center gap-1.5 text-slate-400">
            <span class="h-2.5 w-2.5 rounded-full bg-slate-500"></span> Offline
          </span>
          <span class="ml-2 border-l border-slate-700 pl-2 text-slate-400">
            Tip: Click map to pick geofence center
          </span>
        </div>
      </div>

      <!-- Selected Vehicle Deep Telemetry Bar -->
      <div
        v-if="selectedVehicle"
        class="rounded-2xl border border-slate-800 bg-surface-900/90 p-5"
      >
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <div class="flex items-center gap-2">
              <h3 class="text-sm font-semibold text-white">{{ selectedVehicle.name }}</h3>
              <span class="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                {{ selectedVehicle.model }}
              </span>
            </div>
            <p class="mt-0.5 font-mono text-[11px] text-slate-400">
              TID {{ selectedVehicle.terminalId }} · WGS-84 ({{ selectedVehicle.tcu.lat }},
              {{ selectedVehicle.tcu.lng }}) · Heading {{ Math.round(selectedVehicle.tcu.heading) }}°
            </p>
          </div>
          <RouterLink
            :to="{ path: '/commands', query: { vehicleId: selectedVehicle.id } }"
            class="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
          >
            Open 4G Control →
          </RouterLink>
        </div>

        <div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div class="rounded-xl border border-slate-800 bg-surface-950/70 p-3">
            <div class="text-[10px] uppercase text-slate-500">BMS Pack</div>
            <div class="mt-1 font-mono text-sm font-bold text-emerald-400">
              {{ selectedVehicle.bms.soc }}% · {{ selectedVehicle.bms.voltage }}V
            </div>
            <div class="mt-0.5 font-mono text-[11px] text-slate-400">
              {{ selectedVehicle.bms.current }}A · MOS {{ selectedVehicle.bms.mosTemp }}°C
            </div>
          </div>
          <div class="rounded-xl border border-slate-800 bg-surface-950/70 p-3">
            <div class="text-[10px] uppercase text-slate-500">Cell Balance (12S)</div>
            <div class="mt-1 font-mono text-sm font-bold text-cyan-400">
              Δ {{ selectedVehicle.bms.cellDeltaMv }} mV
            </div>
            <div class="mt-0.5 font-mono text-[11px] text-slate-400">
              SOH {{ selectedVehicle.bms.soh }}% · {{ selectedVehicle.bms.cycleCount }} cycles
            </div>
          </div>
          <div class="rounded-xl border border-slate-800 bg-surface-950/70 p-3">
            <div class="text-[10px] uppercase text-slate-500">MCU Drivetrain</div>
            <div class="mt-1 font-mono text-sm font-bold text-white">
              {{ selectedVehicle.mcu.wheelSpeedKmh }} km/h
            </div>
            <div class="mt-0.5 font-mono text-[11px] text-slate-400">
              {{ selectedVehicle.mcu.powerWatts }}W · {{ selectedVehicle.mcu.cadenceRpm }} RPM
            </div>
          </div>
          <div class="rounded-xl border border-slate-800 bg-surface-950/70 p-3">
            <div class="text-[10px] uppercase text-slate-500">TCU Connectivity</div>
            <div class="mt-1 font-mono text-sm font-bold text-indigo-400">
              CSQ {{ selectedVehicle.tcu.signalStrength }} / 31
            </div>
            <div class="mt-0.5 font-mono text-[11px] text-slate-400">
              {{ selectedVehicle.tcu.satellites }} GNSS sats · Ride #{{ selectedVehicle.tcu.rideNumber }}
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Right Sidebar: Geofences + Alerts -->
    <div class="flex flex-col gap-4 lg:col-span-4">
      <!-- Create Geofence Card -->
      <div class="rounded-2xl border border-slate-800 bg-surface-900/90 p-4">
        <div class="flex items-center justify-between">
          <h3 class="text-sm font-semibold text-white">Geofence Zones (±5m Hysteresis)</h3>
          <span class="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
            Haversine
          </span>
        </div>
        <p class="mt-1 text-[11px] text-slate-400">
          Click anywhere on the map to set coordinates, then save a new circular geofence.
        </p>

        <form class="mt-3 space-y-2.5" @submit.prevent="handleCreateGeofence">
          <input
            v-model="newFence.name"
            type="text"
            required
            placeholder="Zone name (e.g. Jordaan School Zone)"
            class="w-full rounded-lg border border-slate-700 bg-surface-950 px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
          />
          <div class="grid grid-cols-2 gap-2">
            <select
              v-model="newFence.type"
              class="rounded-lg border border-slate-700 bg-surface-950 px-2.5 py-1.5 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
            >
              <option value="safe_zone">Safe Zone</option>
              <option value="fleet_hub">Fleet Hub</option>
              <option value="restricted">Restricted Area</option>
            </select>
            <input
              v-model.number="newFence.radiusM"
              type="number"
              min="100"
              max="2000"
              step="50"
              placeholder="Radius (m)"
              class="rounded-lg border border-slate-700 bg-surface-950 px-3 py-1.5 font-mono text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div class="grid grid-cols-2 gap-2 font-mono text-[11px]">
            <input
              v-model.number="newFence.lat"
              type="number"
              step="0.0001"
              class="rounded-lg border border-slate-800 bg-surface-950 px-2.5 py-1.5 text-slate-300"
            />
            <input
              v-model.number="newFence.lng"
              type="number"
              step="0.0001"
              class="rounded-lg border border-slate-800 bg-surface-950 px-2.5 py-1.5 text-slate-300"
            />
          </div>
          <button
            type="submit"
            :disabled="savingFence"
            class="w-full rounded-lg bg-emerald-500 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            {{ savingFence ? 'Saving via Mock API...' : '+ Add Circular Geofence' }}
          </button>
        </form>

        <!-- Existing Geofences -->
        <div class="mt-4 max-h-44 space-y-2 overflow-y-auto pr-1">
          <div
            v-for="gf in geofences"
            :key="gf.id"
            class="flex items-center justify-between rounded-xl border border-slate-800 bg-surface-950/70 px-3 py-2 text-xs"
          >
            <div class="min-w-0">
              <div class="truncate font-medium text-slate-200">{{ gf.name }}</div>
              <div class="font-mono text-[10px] text-slate-400">
                {{ gf.type }} · R={{ gf.radiusM }}m (±{{ gf.bufferM }}m)
              </div>
            </div>
            <button
              class="ml-2 rounded p-1 text-slate-500 transition hover:bg-rose-500/15 hover:text-rose-400"
              title="Delete geofence"
              @click="handleDeleteGeofence(gf.id)"
            >
              <Trash2 class="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      <!-- Live Geofence Alert Feed -->
      <div class="flex flex-1 flex-col rounded-2xl border border-slate-800 bg-surface-900/90 p-4">
        <div class="mb-3 flex items-center justify-between">
          <h3 class="text-sm font-semibold text-white">Live Geofence Events</h3>
          <span class="font-mono text-[11px] text-slate-400">{{ alerts.length }} events</span>
        </div>
        <div class="max-h-72 flex-1 space-y-2 overflow-y-auto pr-1">
          <div
            v-for="a in alerts"
            :key="a.id"
            class="rounded-xl border border-slate-800/80 bg-surface-950/70 p-2.5 text-xs"
          >
            <div class="flex items-center justify-between">
              <span class="font-semibold text-slate-200">{{ a.vehicleName }}</span>
              <span
                class="rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold"
                :class="
                  a.event === 'ENTERED'
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-amber-500/15 text-amber-300'
                "
              >
                {{ a.event }}
              </span>
            </div>
            <div class="mt-1 flex items-center justify-between text-[11px] text-slate-400">
              <span>{{ a.geofenceName }} ({{ a.distanceM }}m)</span>
              <span class="font-mono text-[10px]">{{ formatTime(a.timestamp) }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, reactive, ref } from 'vue';
import { useRoute } from 'vue-router';
import L from 'leaflet';
import { Trash2 } from 'lucide-vue-next';
import { fleetApi } from '@/api/http';
import type { Geofence, GeofenceAlert, Vehicle } from '@/types/iot';

const route = useRoute();
const mapRef = ref<HTMLElement | null>(null);
const vehicles = ref<Vehicle[]>([]);
const geofences = ref<Geofence[]>([]);
const alerts = ref<GeofenceAlert[]>([]);
const selectedVehicle = ref<Vehicle | null>(null);
const savingFence = ref(false);

const newFence = reactive({
  name: '',
  type: 'safe_zone' as Geofence['type'],
  lat: 52.368,
  lng: 4.892,
  radiusM: 400,
});

let map: L.Map | null = null;
const markers = new Map<string, L.CircleMarker>();
const trails = new Map<string, L.Polyline>();
const fenceCircles = new Map<string, L.Circle>();
let pollTimer: number | null = null;

function statusColor(status: Vehicle['status']): string {
  switch (status) {
    case 'riding':
      return '#10b981';
    case 'charging':
      return '#22d3ee';
    case 'parked':
      return '#f59e0b';
    case 'offline':
      return '#64748b';
  }
}

function fenceColor(type: Geofence['type']): string {
  switch (type) {
    case 'fleet_hub':
      return '#22d3ee';
    case 'safe_zone':
      return '#10b981';
    case 'restricted':
      return '#f43f5e';
  }
}

function initMap() {
  if (!mapRef.value) return;
  map = L.map(mapRef.value, {
    center: [52.369, 4.896],
    zoom: 13,
    zoomControl: true,
  });

  // Free Esri Dark Gray Canvas tiles (base + street/place labels) — native dark SaaS style, no API key required
  L.tileLayer(
    'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    {
      attribution: '&copy; Esri, HERE, Garmin, OpenStreetMap contributors',
      maxZoom: 16,
    }
  ).addTo(map);

  L.tileLayer(
    'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
    {
      maxZoom: 16,
      opacity: 0.85,
    }
  ).addTo(map);

  map.on('click', (e: L.LeafletMouseEvent) => {
    newFence.lat = Number(e.latlng.lat.toFixed(5));
    newFence.lng = Number(e.latlng.lng.toFixed(5));
  });
}

function syncMapLayers() {
  if (!map) return;

  // Sync vehicle markers & trailing paths
  for (const v of vehicles.value) {
    const color = statusColor(v.status);
    const latlng: [number, number] = [v.tcu.lat, v.tcu.lng];
    const isSelected = selectedVehicle.value?.id === v.id;

    const existing = markers.get(v.id);
    if (existing) {
      existing.setLatLng(latlng);
      existing.setStyle({
        fillColor: color,
        color: isSelected ? '#ffffff' : color,
        weight: isSelected ? 3 : 2,
        radius: isSelected ? 9 : 7,
      });
      existing.setTooltipContent(
        `<b>${v.name}</b><br/>SOC ${v.bms.soc}% · ${v.mcu.wheelSpeedKmh} km/h`
      );
    } else {
      const m = L.circleMarker(latlng, {
        radius: isSelected ? 9 : 7,
        fillColor: color,
        color: isSelected ? '#ffffff' : color,
        weight: isSelected ? 3 : 2,
        opacity: 1,
        fillOpacity: 0.9,
      })
        .bindTooltip(`<b>${v.name}</b><br/>SOC ${v.bms.soc}% · ${v.mcu.wheelSpeedKmh} km/h`, {
          direction: 'top',
        })
        .on('click', () => {
          selectedVehicle.value = v;
          syncMapLayers();
        })
        .addTo(map);
      markers.set(v.id, m);
    }

    const existingTrail = trails.get(v.id);
    if (v.recentPath.length > 1) {
      if (existingTrail) {
        existingTrail.setLatLngs(v.recentPath);
      } else {
        const poly = L.polyline(v.recentPath, {
          color,
          weight: 2.5,
          opacity: 0.55,
          dashArray: '4 4',
        }).addTo(map);
        trails.set(v.id, poly);
      }
    }
  }

  // Sync geofence circles
  const activeIds = new Set(geofences.value.map((g) => g.id));
  for (const [id, circle] of fenceCircles.entries()) {
    if (!activeIds.has(id)) {
      circle.remove();
      fenceCircles.delete(id);
    }
  }
  for (const gf of geofences.value) {
    if (!fenceCircles.has(gf.id)) {
      const color = fenceColor(gf.type);
      const circle = L.circle([gf.lat, gf.lng], {
        radius: gf.radiusM,
        color,
        weight: 1.5,
        fillColor: color,
        fillOpacity: 0.12,
      })
        .bindTooltip(`${gf.name} (R=${gf.radiusM}m ±${gf.bufferM}m)`)
        .addTo(map);
      fenceCircles.set(gf.id, circle);
    }
  }
}

async function fetchState() {
  const [vList, gfData] = await Promise.all([fleetApi.getVehicles(), fleetApi.getGeofences()]);
  vehicles.value = vList;
  geofences.value = gfData.geofences;
  alerts.value = gfData.alerts;

  if (selectedVehicle.value) {
    selectedVehicle.value =
      vList.find((v) => v.id === selectedVehicle.value?.id) || vList[0] || null;
  } else {
    const queryId = route.query.vehicleId as string | undefined;
    selectedVehicle.value = vList.find((v) => v.id === queryId) || vList[0] || null;
    if (selectedVehicle.value && map) {
      map.setView([selectedVehicle.value.tcu.lat, selectedVehicle.value.tcu.lng], 14);
    }
  }
  syncMapLayers();
}

async function handleCreateGeofence() {
  if (!newFence.name.trim()) return;
  savingFence.value = true;
  try {
    await fleetApi.createGeofence({ ...newFence });
    newFence.name = '';
    await fetchState();
  } finally {
    savingFence.value = false;
  }
}

async function handleDeleteGeofence(id: string) {
  await fleetApi.deleteGeofence(id);
  await fetchState();
}

function formatTime(ts: number) {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

onMounted(async () => {
  initMap();
  await fetchState();
  pollTimer = window.setInterval(fetchState, 2500);
});

onUnmounted(() => {
  if (pollTimer !== null) clearInterval(pollTimer);
  map?.remove();
});
</script>
