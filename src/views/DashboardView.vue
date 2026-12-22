<template>
  <div class="mx-auto max-w-7xl space-y-6">
    <!-- Top KPI Row -->
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div
        v-for="kpi in kpiCards"
        :key="kpi.label"
        class="rounded-2xl border border-slate-800/90 bg-surface-900/90 p-5 transition hover:border-slate-700"
      >
        <div class="flex items-center justify-between">
          <span class="text-xs font-medium uppercase tracking-wider text-slate-400">
            {{ kpi.label }}
          </span>
          <div class="rounded-lg p-2" :class="kpi.iconBg">
            <component :is="kpi.icon" class="h-4 w-4" :class="kpi.iconColor" />
          </div>
        </div>
        <div class="mt-3 flex items-baseline gap-2">
          <span class="font-mono text-2xl font-bold text-white">{{ kpi.value }}</span>
          <span class="text-xs font-medium" :class="kpi.subColor">{{ kpi.sub }}</span>
        </div>
      </div>
    </div>

    <!-- Charts Grid -->
    <div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div class="rounded-2xl border border-slate-800/90 bg-surface-900/90 p-5 lg:col-span-2">
        <div class="mb-4 flex items-center justify-between">
          <div>
            <h2 class="text-sm font-semibold text-white">7-Day Fleet Mileage & Ride Sessions</h2>
            <p class="text-xs text-slate-400">
              Aggregated from time-series telemetry (rideNumber session state machine)
            </p>
          </div>
          <span class="rounded-md bg-slate-800 px-2.5 py-1 font-mono text-[11px] text-slate-300">
            Time-Series Analytics
          </span>
        </div>
        <div ref="mileageChartRef" class="h-64 w-full"></div>
      </div>

      <div class="rounded-2xl border border-slate-800/90 bg-surface-900/90 p-5">
        <div class="mb-4">
          <h2 class="text-sm font-semibold text-white">Battery SOC Distribution</h2>
          <p class="text-xs text-slate-400">Real-time BMS pack state across active fleet</p>
        </div>
        <div ref="socChartRef" class="h-64 w-full"></div>
      </div>
    </div>

    <!-- Live Fleet Telemetry Table -->
    <div class="rounded-2xl border border-slate-800/90 bg-surface-900/90">
      <div
        class="flex flex-col gap-3 border-b border-slate-800/80 p-5 sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <h2 class="text-sm font-semibold text-white">Live Fleet Shadow Table (TCU / BMS / MCU)</h2>
          <p class="text-xs text-slate-400">
            Auto-refreshed every 3s via simulated Axios REST polling · Click a vehicle to control or track
          </p>
        </div>
        <div class="flex items-center gap-2">
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Search ID, model, rider..."
            class="w-full rounded-lg border border-slate-700/80 bg-surface-950 px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:border-emerald-500 focus:outline-none sm:w-56"
          />
          <select
            v-model="statusFilter"
            class="rounded-lg border border-slate-700/80 bg-surface-950 px-2.5 py-1.5 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
          >
            <option value="all">All Status</option>
            <option value="riding">Riding</option>
            <option value="parked">Parked</option>
            <option value="charging">Charging</option>
            <option value="offline">Offline</option>
          </select>
        </div>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full text-left text-xs">
          <thead class="border-b border-slate-800/80 bg-surface-950/60 text-[11px] uppercase tracking-wider text-slate-400">
            <tr>
              <th class="px-5 py-3">Vehicle / Terminal ID</th>
              <th class="px-4 py-3">Status</th>
              <th class="px-4 py-3">BMS Battery</th>
              <th class="px-4 py-3">Speed / Power</th>
              <th class="px-4 py-3">4G / GNSS</th>
              <th class="px-4 py-3">Odometer</th>
              <th class="px-5 py-3 text-right">Quick Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-800/70">
            <tr
              v-for="v in filteredVehicles"
              :key="v.id"
              class="transition hover:bg-slate-800/35"
            >
              <td class="px-5 py-3.5">
                <div class="font-semibold text-slate-100">{{ v.name }}</div>
                <div class="mt-0.5 font-mono text-[11px] text-slate-400">
                  {{ v.id }} · TID {{ v.terminalId }} · {{ v.riderName }}
                </div>
              </td>
              <td class="px-4 py-3.5">
                <span
                  class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize"
                  :class="statusBadgeClass(v.status)"
                >
                  <span class="h-1.5 w-1.5 rounded-full" :class="statusDotClass(v.status)"></span>
                  {{ v.status }}
                </span>
                <div class="mt-1 font-mono text-[10px] text-slate-500">
                  ACC {{ v.accOn ? 'ON' : 'OFF' }} · {{ v.locked ? 'LOCKED' : 'UNLOCKED' }}
                </div>
              </td>
              <td class="px-4 py-3.5">
                <div class="flex items-center gap-2">
                  <div class="h-2 w-16 overflow-hidden rounded-full bg-slate-800">
                    <div
                      class="h-full rounded-full transition-all duration-500"
                      :class="socBarColor(v.bms.soc)"
                      :style="{ width: `${v.bms.soc}%` }"
                    ></div>
                  </div>
                  <span class="font-mono font-semibold text-slate-200">{{ v.bms.soc }}%</span>
                </div>
                <div class="mt-1 font-mono text-[11px] text-slate-400">
                  {{ v.bms.voltage }}V · {{ v.bms.current >= 0 ? '+' : '' }}{{ v.bms.current }}A · Δ{{ v.bms.cellDeltaMv }}mV
                </div>
              </td>
              <td class="px-4 py-3.5 font-mono">
                <div class="text-slate-100">{{ v.mcu.wheelSpeedKmh }} km/h</div>
                <div class="mt-0.5 text-[11px] text-slate-400">
                  {{ v.mcu.powerWatts }}W · {{ v.mcu.assistLevel }}
                </div>
              </td>
              <td class="px-4 py-3.5 font-mono">
                <div class="text-slate-200">CSQ {{ v.tcu.signalStrength }}</div>
                <div class="mt-0.5 text-[11px] text-slate-400">{{ v.tcu.satellites }} sats</div>
              </td>
              <td class="px-4 py-3.5 font-mono text-slate-200">
                {{ v.tcu.odometerKm.toFixed(1) }} km
                <div class="mt-0.5 text-[10px] text-slate-500">{{ v.firmwareVersion }}</div>
              </td>
              <td class="px-5 py-3.5 text-right">
                <div class="inline-flex items-center gap-1.5">
                  <RouterLink
                    :to="{ path: '/map', query: { vehicleId: v.id } }"
                    class="rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:border-cyan-500/50 hover:text-cyan-300"
                  >
                    Track
                  </RouterLink>
                  <RouterLink
                    :to="{ path: '/commands', query: { vehicleId: v.id } }"
                    class="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 transition hover:bg-emerald-500/20"
                  >
                    Control
                  </RouterLink>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import * as echarts from 'echarts';
import { Activity, BatteryCharging, Navigation, ShieldCheck } from 'lucide-vue-next';
import { fleetApi } from '@/api/http';
import type { DashboardOverview, Vehicle, VehicleStatus } from '@/types/iot';

const overview = ref<DashboardOverview | null>(null);
const vehicles = ref<Vehicle[]>([]);
const searchQuery = ref('');
const statusFilter = ref<'all' | VehicleStatus>('all');

const mileageChartRef = ref<HTMLElement | null>(null);
const socChartRef = ref<HTMLElement | null>(null);
let mileageChart: echarts.ECharts | null = null;
let socChart: echarts.ECharts | null = null;
let pollTimer: number | null = null;

const kpiCards = computed(() => {
  const o = overview.value;
  return [
    {
      label: 'Online Fleet',
      value: o ? `${o.onlineVehicles} / ${o.totalVehicles}` : '—',
      sub: o ? `${o.ridingVehicles} riding now` : 'loading...',
      subColor: 'text-emerald-400',
      icon: Activity,
      iconBg: 'bg-emerald-500/15',
      iconColor: 'text-emerald-400',
    },
    {
      label: 'Fleet Avg SOC',
      value: o ? `${o.avgSoc}%` : '—',
      sub: o ? `${o.chargingVehicles} charging` : '',
      subColor: 'text-cyan-400',
      icon: BatteryCharging,
      iconBg: 'bg-cyan-500/15',
      iconColor: 'text-cyan-400',
    },
    {
      label: 'Distance Today',
      value: o ? `${o.totalMileageTodayKm} km` : '—',
      sub: '+14.2% vs avg',
      subColor: 'text-indigo-400',
      icon: Navigation,
      iconBg: 'bg-indigo-500/15',
      iconColor: 'text-indigo-400',
    },
    {
      label: '4G Command ACK',
      value: o ? `${o.commandSuccessRate}%` : '—',
      sub: o ? `${o.commands24h} cmds / 24h` : '',
      subColor: 'text-amber-400',
      icon: ShieldCheck,
      iconBg: 'bg-amber-500/15',
      iconColor: 'text-amber-400',
    },
  ];
});

const filteredVehicles = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return vehicles.value.filter((v) => {
    const matchStatus = statusFilter.value === 'all' || v.status === statusFilter.value;
    const matchQuery =
      !q ||
      v.id.toLowerCase().includes(q) ||
      v.name.toLowerCase().includes(q) ||
      v.model.toLowerCase().includes(q) ||
      v.riderName.toLowerCase().includes(q) ||
      String(v.terminalId).includes(q);
    return matchStatus && matchQuery;
  });
});

function statusBadgeClass(status: VehicleStatus) {
  switch (status) {
    case 'riding':
      return 'bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-500/30';
    case 'charging':
      return 'bg-cyan-500/15 text-cyan-300 ring-1 ring-inset ring-cyan-500/30';
    case 'parked':
      return 'bg-amber-500/15 text-amber-300 ring-1 ring-inset ring-amber-500/30';
    case 'offline':
      return 'bg-slate-700/60 text-slate-400 ring-1 ring-inset ring-slate-600/50';
  }
}

function statusDotClass(status: VehicleStatus) {
  switch (status) {
    case 'riding':
      return 'bg-emerald-400';
    case 'charging':
      return 'bg-cyan-400';
    case 'parked':
      return 'bg-amber-400';
    case 'offline':
      return 'bg-slate-500';
  }
}

function socBarColor(soc: number) {
  if (soc >= 60) return 'bg-emerald-400';
  if (soc >= 30) return 'bg-amber-400';
  return 'bg-rose-500';
}

function renderCharts() {
  if (!overview.value) return;

  if (mileageChartRef.value) {
    if (!mileageChart) mileageChart = echarts.init(mileageChartRef.value);
    mileageChart.setOption({
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#0f172a',
        borderColor: '#1e293b',
        textStyle: { color: '#f1f5f9', fontSize: 12 },
      },
      legend: {
        data: ['Mileage (km)', 'Ride Sessions'],
        textStyle: { color: '#94a3b8', fontSize: 11 },
        right: 0,
      },
      grid: { left: 40, right: 40, top: 34, bottom: 26 },
      xAxis: {
        type: 'category',
        data: overview.value.dailyMileageTrend.map((d) => d.day),
        axisLine: { lineStyle: { color: '#334155' } },
        axisLabel: { color: '#94a3b8', fontSize: 11 },
      },
      yAxis: [
        {
          type: 'value',
          splitLine: { lineStyle: { color: '#1e293b', type: 'dashed' } },
          axisLabel: { color: '#94a3b8', fontSize: 11 },
        },
        {
          type: 'value',
          splitLine: { show: false },
          axisLabel: { color: '#64748b', fontSize: 11 },
        },
      ],
      series: [
        {
          name: 'Mileage (km)',
          type: 'bar',
          barWidth: 20,
          itemStyle: {
            borderRadius: [6, 6, 0, 0],
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: '#10b981' },
              { offset: 1, color: '#065f46' },
            ]),
          },
          data: overview.value.dailyMileageTrend.map((d) => d.km),
        },
        {
          name: 'Ride Sessions',
          type: 'line',
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 7,
          lineStyle: { color: '#22d3ee', width: 2.5 },
          itemStyle: { color: '#22d3ee' },
          data: overview.value.dailyMileageTrend.map((d) => d.rides),
        },
      ],
    });
  }

  if (socChartRef.value) {
    if (!socChart) socChart = echarts.init(socChartRef.value);
    const colors = ['#f43f5e', '#f59e0b', '#22d3ee', '#10b981'];
    socChart.setOption({
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'item',
        backgroundColor: '#0f172a',
        borderColor: '#1e293b',
        textStyle: { color: '#f1f5f9', fontSize: 12 },
      },
      legend: {
        bottom: 0,
        textStyle: { color: '#94a3b8', fontSize: 11 },
      },
      series: [
        {
          name: 'Battery SOC',
          type: 'pie',
          radius: ['48%', '74%'],
          center: ['50%', '44%'],
          itemStyle: { borderRadius: 6, borderColor: '#0b1120', borderWidth: 3 },
          label: { show: false },
          data: overview.value.socDistribution.map((b, idx) => ({
            name: b.bucket,
            value: b.count,
            itemStyle: { color: colors[idx % colors.length] },
          })),
        },
      ],
    });
  }
}

async function fetchData() {
  const [o, list] = await Promise.all([fleetApi.getOverview(), fleetApi.getVehicles()]);
  overview.value = o;
  vehicles.value = list;
  renderCharts();
}

function handleResize() {
  mileageChart?.resize();
  socChart?.resize();
}

onMounted(async () => {
  await fetchData();
  window.addEventListener('resize', handleResize);
  pollTimer = window.setInterval(fetchData, 3000);
});

onUnmounted(() => {
  window.removeEventListener('resize', handleResize);
  if (pollTimer !== null) clearInterval(pollTimer);
  mileageChart?.dispose();
  socChart?.dispose();
});
</script>
