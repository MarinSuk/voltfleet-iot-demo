<template>
  <div class="flex h-screen w-full overflow-hidden bg-surface-950 text-slate-100">
    <!-- Sidebar (Desktop) -->
    <aside
      class="hidden w-64 shrink-0 flex-col border-r border-slate-800/80 bg-surface-900/90 lg:flex"
    >
      <div class="flex h-16 items-center gap-3 border-b border-slate-800/80 px-5">
        <div
          class="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 text-slate-950 shadow-lg shadow-emerald-500/20"
        >
          <Zap class="h-5 w-5 stroke-[2.4]" />
        </div>
        <div>
          <div class="text-sm font-bold tracking-tight text-white">VoltFleet Cloud</div>
          <div class="text-[11px] font-medium text-slate-400">E-Mobility IoT Telematics</div>
        </div>
      </div>

      <nav class="flex-1 space-y-1 p-3">
        <div class="px-3 pb-1.5 pt-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          Operations
        </div>
        <RouterLink
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all"
          :class="
            route.path === item.to
              ? 'bg-emerald-500/12 text-emerald-400 ring-1 ring-inset ring-emerald-500/25'
              : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
          "
        >
          <component :is="item.icon" class="h-4 w-4 shrink-0" />
          <span class="flex-1">{{ item.label }}</span>
          <span
            v-if="item.badge"
            class="rounded bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-cyan-300"
          >
            {{ item.badge }}
          </span>
        </RouterLink>
      </nav>

      <!-- Architecture Note Card -->
      <div class="border-t border-slate-800/80 p-4">
        <div class="rounded-xl border border-slate-800 bg-surface-950/70 p-3">
          <div class="flex items-center gap-2 text-xs font-semibold text-slate-200">
            <Radio class="h-3.5 w-3.5 text-emerald-400" />
            <span>Production Stack Ready</span>
          </div>
          <p class="mt-1.5 text-[11px] leading-relaxed text-slate-400">
            Built with <span class="text-slate-200">Vue 3 + TS + ECharts + Leaflet</span>. Uses an
            Axios Mock Adapter for zero-latency demo; swap <code class="text-emerald-400">VITE_API_BASE_URL</code>
            to connect Spring Boot / MQTT.
          </p>
        </div>
      </div>
    </aside>

    <!-- Main Column -->
    <div class="flex min-w-0 flex-1 flex-col overflow-hidden">
      <!-- Top Bar -->
      <header
        class="flex h-16 shrink-0 items-center justify-between border-b border-slate-800/80 bg-surface-900/70 px-4 backdrop-blur-md lg:px-6"
      >
        <div class="flex items-center gap-3">
          <button
            class="rounded-lg border border-slate-800 p-2 text-slate-400 hover:text-white lg:hidden"
            @click="mobileMenuOpen = !mobileMenuOpen"
          >
            <Menu class="h-4 w-4" />
          </button>
          <div>
            <h1 class="text-base font-semibold text-white">{{ currentTitle }}</h1>
          </div>
        </div>

        <div class="flex items-center gap-2.5 sm:gap-3">
          <!-- Simulated Live Pill -->
          <div
            class="hidden items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300 sm:flex"
          >
            <span class="relative flex h-2 w-2">
              <span
                class="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"
              ></span>
              <span class="relative inline-flex h-2 w-2 rounded-full bg-emerald-400"></span>
            </span>
            <span>{{ isMockMode ? 'Interactive Demo · Simulated 4G Telemetry' : 'Live Backend Connected' }}</span>
          </div>

          <button
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-800/70 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-600 hover:bg-slate-800 hover:text-white"
            :disabled="resetting"
            @click="handleResetDemo"
          >
            <RotateCcw class="h-3.5 w-3.5" :class="{ 'animate-spin': resetting }" />
            <span class="hidden sm:inline">Reset Demo</span>
          </button>
        </div>
      </header>

      <!-- Mobile Nav Drawer -->
      <div
        v-if="mobileMenuOpen"
        class="border-b border-slate-800 bg-surface-900 p-2 lg:hidden"
      >
        <RouterLink
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium"
          :class="
            route.path === item.to
              ? 'bg-emerald-500/15 text-emerald-400'
              : 'text-slate-400 hover:bg-slate-800/60 hover:text-white'
          "
          @click="mobileMenuOpen = false"
        >
          <component :is="item.icon" class="h-4 w-4" />
          <span>{{ item.label }}</span>
        </RouterLink>
      </div>

      <!-- Page Viewport -->
      <main class="flex-1 overflow-y-auto p-4 lg:p-6">
        <RouterView />
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';
import {
  LayoutDashboard,
  MapPin,
  Terminal,
  Cpu,
  Zap,
  Radio,
  RotateCcw,
  Menu,
} from 'lucide-vue-next';
import { fleetApi, isMockMode } from '@/api/http';

const route = useRoute();
const mobileMenuOpen = ref(false);
const resetting = ref(false);

const navItems = [
  { to: '/', label: 'Fleet Overview', icon: LayoutDashboard },
  { to: '/map', label: 'Live Map & Geofences', icon: MapPin, badge: 'LIVE' },
  { to: '/commands', label: '4G Command Console', icon: Terminal, badge: 'MQTT' },
  { to: '/protocol-lab', label: 'CAN Decoder & OTA Lab', icon: Cpu, badge: 'CRC16' },
];

const currentTitle = computed(() => (route.meta?.title as string) || 'Fleet Overview');

async function handleResetDemo() {
  resetting.value = true;
  try {
    await fleetApi.resetDemo();
    window.location.reload();
  } finally {
    resetting.value = false;
  }
}
</script>
