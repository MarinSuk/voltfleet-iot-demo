<template>
  <div class="mx-auto max-w-7xl space-y-6">
    <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <!-- Left: Target Vehicle + Command Buttons -->
      <div class="space-y-5 lg:col-span-5">
        <div class="rounded-2xl border border-slate-800 bg-surface-900/90 p-5">
          <h2 class="text-sm font-semibold text-white">1. Select Target Vehicle</h2>
          <p class="mt-0.5 text-xs text-slate-400">
            Downlink commands publish to <code class="text-cyan-300">voltfleet/down/{terminalId}</code> (MQTT QoS 1)
          </p>

          <select
            v-model="selectedVehicleId"
            class="mt-3 w-full rounded-xl border border-slate-700 bg-surface-950 px-3 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
          >
            <option v-for="v in vehicles" :key="v.id" :value="v.id">
              {{ v.name }} ({{ v.id }} · TID {{ v.terminalId }}) — [{{ v.status.toUpperCase() }}]
            </option>
          </select>

          <div
            v-if="currentVehicle"
            class="mt-4 grid grid-cols-3 gap-2.5 rounded-xl border border-slate-800 bg-surface-950/70 p-3 text-center font-mono text-xs"
          >
            <div>
              <div class="text-[10px] text-slate-500">ACC POWER</div>
              <div class="mt-0.5 font-bold" :class="currentVehicle.accOn ? 'text-emerald-400' : 'text-slate-400'">
                {{ currentVehicle.accOn ? 'ON' : 'OFF' }}
              </div>
            </div>
            <div>
              <div class="text-[10px] text-slate-500">ANTI-THEFT</div>
              <div class="mt-0.5 font-bold" :class="currentVehicle.locked ? 'text-amber-400' : 'text-slate-300'">
                {{ currentVehicle.locked ? 'ARMED' : 'DISARMED' }}
              </div>
            </div>
            <div>
              <div class="text-[10px] text-slate-500">HEADLIGHT</div>
              <div class="mt-0.5 font-bold" :class="currentVehicle.headlightOn ? 'text-cyan-300' : 'text-slate-400'">
                {{ currentVehicle.headlightOn ? 'ON' : 'OFF' }}
              </div>
            </div>
          </div>
        </div>

        <!-- Remote Action Grid -->
        <div class="rounded-2xl border border-slate-800 bg-surface-900/90 p-5">
          <h2 class="text-sm font-semibold text-white">2. Dispatch 4G CAN Command</h2>
          <p class="mt-0.5 text-xs text-slate-400">
            Try arming lock while ACC is ON (guard rejection) or commanding an Offline bike (timeout).
          </p>

          <div class="mt-4 grid grid-cols-2 gap-3">
            <button
              v-for="btn in actionButtons"
              :key="btn.action"
              :disabled="sending || !currentVehicle"
              class="flex flex-col items-start rounded-xl border p-3.5 text-left transition disabled:opacity-50"
              :class="btn.classes"
              @mouseenter="previewAction = btn.action"
              @click="handleSend(btn.action)"
            >
              <div class="flex w-full items-center justify-between">
                <component :is="btn.icon" class="h-4 w-4" />
                <span class="font-mono text-[10px] opacity-75">{{ btn.code }}</span>
              </div>
              <div class="mt-2 text-xs font-semibold">{{ btn.label }}</div>
              <div class="mt-0.5 text-[10px] opacity-75">{{ btn.desc }}</div>
            </button>
          </div>

          <div
            v-if="lastFeedback"
            class="mt-4 rounded-xl border px-3.5 py-2.5 text-xs"
            :class="
              lastFeedback.status === 'ACK_SUCCESS'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                : lastFeedback.status === 'REJECTED'
                ? 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-200'
            "
          >
            <div class="flex items-center justify-between font-semibold">
              <span>{{ lastFeedback.status }}</span>
              <span class="font-mono text-[11px]">{{ lastFeedback.latencyMs }} ms</span>
            </div>
            <div class="mt-1 opacity-90">{{ lastFeedback.message }}</div>
          </div>
        </div>
      </div>

      <!-- Right: Real-Time 32-Byte Binary Frame Inspector -->
      <div class="flex flex-col gap-5 lg:col-span-7">
        <div class="rounded-2xl border border-slate-800 bg-surface-900/90 p-5">
          <div class="flex items-center justify-between">
            <div>
              <h2 class="text-sm font-semibold text-white">Live 32-Byte Big-Endian Frame Inspector</h2>
              <p class="mt-0.5 text-xs text-slate-400">
                Hover or click any action to inspect exact byte-level encoding, <code class="text-slate-200">0xFF</code> masks & BCC XOR checksum
              </p>
            </div>
            <span class="rounded-md bg-cyan-500/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-cyan-300">
              {{ previewAction }}
            </span>
          </div>

          <!-- Raw Hex Dump -->
          <div class="mt-4 rounded-xl border border-slate-800 bg-surface-950 p-4 font-mono text-xs leading-relaxed">
            <div class="mb-2 flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-500">
              <span>MQTT Topic: voltfleet/down/{{ currentVehicle?.terminalId || '—' }} (QoS 1)</span>
              <span>32 Bytes · Big-Endian</span>
            </div>
            <div class="break-all text-emerald-300">{{ previewFrame.hexSpaced }}</div>
          </div>

          <!-- Byte Field Breakdown -->
          <div class="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <div
              v-for="seg in frameSegments"
              :key="seg.label"
              class="rounded-xl border border-slate-800/80 bg-surface-950/60 p-2.5"
            >
              <div class="flex items-center justify-between text-[10px] text-slate-500">
                <span>{{ seg.label }}</span>
                <span class="font-mono">{{ seg.range }}</span>
              </div>
              <div class="mt-1 truncate font-mono text-xs font-semibold" :class="seg.color">
                {{ seg.hex }}
              </div>
            </div>
          </div>
        </div>

        <!-- Audit Log Table -->
        <div class="flex-1 rounded-2xl border border-slate-800 bg-surface-900/90">
          <div class="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
            <h3 class="text-sm font-semibold text-white">Command Execution Audit Log</h3>
            <span class="font-mono text-[11px] text-slate-400">{{ logs.length }} records (persisted)</span>
          </div>
          <div class="max-h-72 overflow-y-auto">
            <table class="w-full text-left text-xs">
              <thead class="sticky top-0 bg-surface-950 text-[10px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th class="px-4 py-2.5">Vehicle / Action</th>
                  <th class="px-3 py-2.5">CAN ID / BCC</th>
                  <th class="px-3 py-2.5">Status</th>
                  <th class="px-4 py-2.5 text-right">RTT / Time</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/70">
                <tr v-for="log in logs" :key="log.id" class="hover:bg-slate-800/30">
                  <td class="px-4 py-2.5">
                    <div class="font-medium text-slate-200">{{ log.vehicleName }}</div>
                    <div class="font-mono text-[10px] text-cyan-300">{{ log.action }}</div>
                  </td>
                  <td class="px-3 py-2.5 font-mono text-[11px] text-slate-400">
                    <div>0x{{ log.canIdHex }}</div>
                    <div class="text-[10px] text-slate-500">BCC 0x{{ log.bccHex }}</div>
                  </td>
                  <td class="px-3 py-2.5">
                    <span
                      class="inline-block rounded px-2 py-0.5 font-mono text-[10px] font-semibold"
                      :class="
                        log.status === 'ACK_SUCCESS'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : log.status === 'REJECTED'
                          ? 'bg-amber-500/15 text-amber-300'
                          : 'bg-rose-500/15 text-rose-300'
                      "
                    >
                      {{ log.status }}
                    </span>
                    <div class="mt-0.5 max-w-[200px] truncate text-[10px] text-slate-400" :title="log.message">
                      {{ log.message }}
                    </div>
                  </td>
                  <td class="px-4 py-2.5 text-right font-mono text-[11px] text-slate-300">
                    <div>{{ log.latencyMs }}ms</div>
                    <div class="text-[10px] text-slate-500">{{ formatTime(log.timestamp) }}</div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { Power, PowerOff, Lock, Unlock, Volume2, Sun } from 'lucide-vue-next';
import { fleetApi } from '@/api/http';
import { buildRemoteCommandFrame } from '@/utils/protocol';
import type { CommandAction, CommandLog, Vehicle } from '@/types/iot';

const route = useRoute();
const vehicles = ref<Vehicle[]>([]);
const selectedVehicleId = ref('');
const logs = ref<CommandLog[]>([]);
const sending = ref(false);
const previewAction = ref<CommandAction>('POWER_ON');
const lastFeedback = ref<CommandLog | null>(null);

const actionButtons: {
  action: CommandAction;
  label: string;
  desc: string;
  code: string;
  icon: unknown;
  classes: string;
}[] = [
  {
    action: 'POWER_ON',
    label: 'Power ON (ACC)',
    desc: 'Wake vehicle & start telemetry',
    code: '0x01',
    icon: Power,
    classes: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20',
  },
  {
    action: 'POWER_OFF',
    label: 'Power OFF',
    desc: 'Cut ACC & settle active trip',
    code: '0x02',
    icon: PowerOff,
    classes: 'border-slate-700 bg-slate-800/70 text-slate-200 hover:bg-slate-800',
  },
  {
    action: 'ARM_LOCK',
    label: 'Arm Anti-Theft',
    desc: 'Requires ACC OFF safety guard',
    code: '0x03',
    icon: Lock,
    classes: 'border-amber-500/30 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20',
  },
  {
    action: 'DISARM_UNLOCK',
    label: 'Disarm / Unlock',
    desc: 'Release immobilizer lock',
    code: '0x04',
    icon: Unlock,
    classes: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20',
  },
  {
    action: 'FIND_VEHICLE',
    label: 'Find Vehicle',
    desc: 'Trigger horn + hazard blink',
    code: '0x05',
    icon: Volume2,
    classes: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-200 hover:bg-indigo-500/20',
  },
  {
    action: 'HEADLIGHT_TOGGLE',
    label: 'Toggle Headlight',
    desc: 'ECU CAN 0x1801A002 LED control',
    code: 'ECU',
    icon: Sun,
    classes: 'border-purple-500/30 bg-purple-500/10 text-purple-200 hover:bg-purple-500/20',
  },
];

const currentVehicle = computed(
  () => vehicles.value.find((v) => v.id === selectedVehicleId.value) || null
);

const previewFrame = computed(() => {
  const tid = currentVehicle.value?.terminalId || 730000101;
  const targetLight = !(currentVehicle.value?.headlightOn ?? false);
  return buildRemoteCommandFrame(tid, previewAction.value, Date.now(), targetLight);
});

const frameSegments = computed(() => {
  const parts = previewFrame.value.hexSpaced.split(' ');
  return [
    { label: 'Magic / Ver / Cmd', range: '[0..2]', hex: parts.slice(0, 3).join(' '), color: 'text-slate-200' },
    { label: 'Payload Length', range: '[3..4]', hex: parts.slice(3, 5).join(' '), color: 'text-indigo-300' },
    { label: 'Terminal ID (BE)', range: '[5..8]', hex: parts.slice(5, 9).join(' '), color: 'text-cyan-300' },
    { label: 'Corr. Timestamp', range: '[9..12]', hex: parts.slice(9, 13).join(' '), color: 'text-emerald-300' },
    { label: 'CAN Frame ID', range: '[18..21]', hex: parts.slice(18, 22).join(' '), color: 'text-amber-300' },
    { label: 'BCC XOR + Tail', range: '[30..31]', hex: parts.slice(30, 32).join(' '), color: 'text-rose-300' },
  ];
});

async function handleSend(action: CommandAction) {
  if (!currentVehicle.value) return;
  previewAction.value = action;
  sending.value = true;
  try {
    const res = await fleetApi.sendCommand(currentVehicle.value.id, action);
    lastFeedback.value = res.log;
    const idx = vehicles.value.findIndex((v) => v.id === res.vehicle.id);
    if (idx !== -1) vehicles.value[idx] = res.vehicle;
    logs.value = await fleetApi.getCommandLogs();
  } finally {
    sending.value = false;
  }
}

function formatTime(ts: number) {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

onMounted(async () => {
  const [vList, cmdLogs] = await Promise.all([fleetApi.getVehicles(), fleetApi.getCommandLogs()]);
  vehicles.value = vList;
  logs.value = cmdLogs;
  const queryId = route.query.vehicleId as string | undefined;
  selectedVehicleId.value = vList.find((v) => v.id === queryId)?.id || vList[0]?.id || '';
});
</script>
