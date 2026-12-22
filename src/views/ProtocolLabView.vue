<template>
  <div class="mx-auto max-w-7xl space-y-6">
    <!-- Tab Switcher -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="inline-flex rounded-xl border border-slate-800 bg-surface-900 p-1">
        <button
          class="rounded-lg px-4 py-2 text-xs font-semibold transition"
          :class="
            activeTab === 'can'
              ? 'bg-emerald-500 text-slate-950'
              : 'text-slate-400 hover:text-white'
          "
          @click="activeTab = 'can'"
        >
          CAN 2.0B Hex Telemetry Decoder
        </button>
        <button
          class="rounded-lg px-4 py-2 text-xs font-semibold transition"
          :class="
            activeTab === 'ota'
              ? 'bg-emerald-500 text-slate-950'
              : 'text-slate-400 hover:text-white'
          "
          @click="activeTab = 'ota'"
        >
          OTA 256B Chunker & Modbus CRC-16
        </button>
      </div>
      <div class="text-xs text-slate-400">
        Zero-dependency browser binary engine · Same algorithms used in production Java/IoT pipelines
      </div>
    </div>

    <!-- TAB 1: CAN 2.0B DECODER -->
    <div v-if="activeTab === 'can'" class="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div class="space-y-4 lg:col-span-5">
        <div class="rounded-2xl border border-slate-800 bg-surface-900/90 p-5">
          <h2 class="text-sm font-semibold text-white">Raw Hex Uplink Packet</h2>
          <p class="mt-1 text-xs text-slate-400">
            Load a sample CAN 2.0B frame or modify any byte to test BCC validation, bitmask extraction, and signed two’s complement decoding.
          </p>

          <div class="mt-3 flex flex-wrap gap-2">
            <button
              class="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-medium text-emerald-300 hover:border-emerald-500/50"
              @click="loadSample('battery_and_tcu')"
            >
              Preset: BMS (-12.4A, -4°C) + TCU
            </button>
            <button
              class="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-medium text-cyan-300 hover:border-cyan-500/50"
              @click="loadSample('gnss_and_dcu')"
            >
              Preset: GNSS (WGS-84) + DCU
            </button>
            <button
              class="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-medium text-rose-300 hover:border-rose-500/50"
              @click="loadSample('corrupted_bcc')"
            >
              Preset: Corrupted BCC
            </button>
          </div>

          <textarea
            v-model="hexInput"
            rows="6"
            spellcheck="false"
            class="mt-3 w-full rounded-xl border border-slate-700 bg-surface-950 p-3 font-mono text-xs text-emerald-300 focus:border-emerald-500 focus:outline-none"
          ></textarea>

          <button
            class="mt-3 w-full rounded-xl bg-emerald-500 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
            @click="runDecode"
          >
            Decode Binary Packet via API
          </button>
        </div>
      </div>

      <div class="space-y-4 lg:col-span-7">
        <div
          v-if="decoded && !decoded.valid"
          class="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-5 text-sm text-rose-200"
        >
          {{ decoded.error }}
        </div>

        <template v-else-if="decoded && decoded.valid">
          <!-- Outer Envelope -->
          <div class="rounded-2xl border border-slate-800 bg-surface-900/90 p-5">
            <div class="flex items-center justify-between">
              <h3 class="text-sm font-semibold text-white">Outer Frame Envelope & Integrity Check</h3>
              <span
                class="rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold"
                :class="
                  decoded.frameHeader.bccValid
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-rose-500/15 text-rose-300'
                "
              >
                {{
                  decoded.frameHeader.bccValid
                    ? `BCC PASS (0x${decoded.frameHeader.bccActual})`
                    : `BCC MISMATCH (got 0x${decoded.frameHeader.bccActual}, exp 0x${decoded.frameHeader.bccExpected})`
                }}
              </span>
            </div>

            <div class="mt-4 grid grid-cols-2 gap-3 font-mono text-xs sm:grid-cols-4">
              <div class="rounded-xl border border-slate-800 bg-surface-950/70 p-2.5">
                <div class="text-[10px] text-slate-500">Terminal ID</div>
                <div class="mt-0.5 font-semibold text-cyan-300">{{ decoded.frameHeader.terminalId }}</div>
              </div>
              <div class="rounded-xl border border-slate-800 bg-surface-950/70 p-2.5">
                <div class="text-[10px] text-slate-500">Ride Session</div>
                <div class="mt-0.5 font-semibold text-slate-200">#{{ decoded.frameHeader.rideNumber }}</div>
              </div>
              <div class="rounded-xl border border-slate-800 bg-surface-950/70 p-2.5">
                <div class="text-[10px] text-slate-500">Payload Size</div>
                <div class="mt-0.5 font-semibold text-slate-200">{{ decoded.frameHeader.payloadBytes }} B</div>
              </div>
              <div class="rounded-xl border border-slate-800 bg-surface-950/70 p-2.5">
                <div class="text-[10px] text-slate-500">Tail Byte</div>
                <div class="mt-0.5 font-semibold text-emerald-300">{{ decoded.frameHeader.tailByte }}</div>
              </div>
            </div>
          </div>

          <!-- Decoded CAN 2.0B Frames -->
          <div
            v-for="(frame, idx) in decoded.canFrames"
            :key="idx"
            class="rounded-2xl border border-slate-800 bg-surface-900/90 p-5"
          >
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <span class="rounded bg-indigo-500/20 px-2 py-0.5 font-mono text-xs font-bold text-indigo-300">
                  CAN 0x{{ frame.canId }}
                </span>
                <span class="ml-2 text-sm font-semibold text-white">{{ frame.unit }}</span>
                <p class="mt-1 text-xs text-slate-400">{{ frame.description }}</p>
              </div>
              <code class="rounded bg-surface-950 px-2.5 py-1 font-mono text-[11px] text-slate-300">
                {{ frame.rawDataHex }}
              </code>
            </div>

            <div class="mt-3 divide-y divide-slate-800/70 text-xs">
              <div
                v-for="field in frame.fields"
                :key="field.label"
                class="flex flex-col justify-between gap-1 py-2.5 sm:flex-row sm:items-center"
              >
                <div>
                  <span class="font-medium text-slate-200">{{ field.label }}</span>
                  <span class="ml-2 text-[11px] text-slate-500">{{ field.note }}</span>
                </div>
                <div class="flex items-center gap-3 font-mono">
                  <span class="rounded bg-surface-950 px-2 py-0.5 text-[11px] text-slate-400">
                    {{ field.rawHex }}
                  </span>
                  <span class="font-semibold text-emerald-300">{{ field.value }}</span>
                </div>
              </div>
            </div>
          </div>
        </template>
      </div>
    </div>

    <!-- TAB 2: OTA 256B CHUNKER + MODBUS CRC-16 -->
    <div v-else class="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div class="space-y-4 lg:col-span-4">
        <div class="rounded-2xl border border-slate-800 bg-surface-900/90 p-5">
          <h2 class="text-sm font-semibold text-white">Firmware Slicer & Dual Checksum</h2>
          <p class="mt-1 text-xs text-slate-400">
            Slices firmware binaries into 256-byte BLE/CAN frames with per-chunk Modbus CRC-16 (poly
            <code class="text-cyan-300">0xA001</code>) + full-file CRC-16 anti-brick verification.
          </p>

          <div class="mt-4 space-y-3">
            <div>
              <label class="text-[11px] font-medium text-slate-400">Target Hardware Unit</label>
              <select
                v-model="otaUnit"
                class="mt-1 w-full rounded-lg border border-slate-700 bg-surface-950 px-3 py-2 text-xs text-white"
              >
                <option value="DCU">DCU — Smart Dashboard (0x5512)</option>
                <option value="MCU">MCU — Motor Controller (0x5511)</option>
                <option value="BMS">BMS — Battery Management (0x5513)</option>
                <option value="ECU">ECU — Lighting & Body Ctrl (0x5514)</option>
              </select>
            </div>

            <div>
              <label class="text-[11px] font-medium text-slate-400">Upload Any Binary File (.bin / .hex)</label>
              <input
                type="file"
                class="mt-1 block w-full cursor-pointer rounded-lg border border-slate-700 bg-surface-950 text-xs text-slate-300 file:mr-3 file:border-0 file:bg-slate-800 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-emerald-300"
                @change="handleFileUpload"
              />
            </div>

            <button
              class="w-full rounded-xl bg-emerald-500 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
              @click="generateDemoFirmware"
            >
              Generate Sample 2.4 KB Firmware Image
            </button>
          </div>
        </div>

        <div
          v-if="otaResult"
          class="rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-5 font-mono text-xs"
        >
          <div class="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
            Package Manifest Summary
          </div>
          <div class="mt-3 space-y-2 text-slate-300">
            <div class="flex justify-between">
              <span class="text-slate-500">Filename</span>
              <span>{{ otaResult.firmwareName }}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-500">Target ECU</span>
              <span class="text-cyan-300">{{ otaResult.targetUnit }}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-500">File Size</span>
              <span>{{ otaResult.totalBytes }} bytes</span>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-500">256B Chunks</span>
              <span>{{ otaResult.totalChunks }} frames</span>
            </div>
            <div class="flex justify-between border-t border-slate-800 pt-2">
              <span class="text-slate-400">Full-File CRC-16</span>
              <span class="font-bold text-emerald-300">0x{{ otaResult.fullFileCrc16Hex }}</span>
            </div>
          </div>
        </div>
      </div>

      <div class="lg:col-span-8">
        <div class="rounded-2xl border border-slate-800 bg-surface-900/90">
          <div class="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
            <h3 class="text-sm font-semibold text-white">Generated OTA Transmission Frames</h3>
            <span class="font-mono text-[11px] text-slate-400">
              Showing up to first 50 chunks
            </span>
          </div>
          <div class="max-h-[520px] overflow-x-auto overflow-y-auto">
            <table class="w-full text-left font-mono text-xs">
              <thead class="sticky top-0 bg-surface-950 text-[10px] uppercase text-slate-500">
                <tr>
                  <th class="px-4 py-2.5">Seq #</th>
                  <th class="px-3 py-2.5">Payload / Frame</th>
                  <th class="px-3 py-2.5">Chunk CRC-16</th>
                  <th class="px-3 py-2.5">Frame XOR</th>
                  <th class="px-4 py-2.5">Hex Envelope Preview</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/70">
                <tr v-for="chunk in visibleChunks" :key="chunk.index" class="hover:bg-slate-800/30">
                  <td class="px-4 py-2.5 font-semibold text-slate-200">
                    #{{ String(chunk.index).padStart(3, '0') }}
                  </td>
                  <td class="px-3 py-2.5 text-slate-400">
                    {{ chunk.payloadLength }}B / {{ chunk.frameLength }}B
                  </td>
                  <td class="px-3 py-2.5 font-semibold text-cyan-300">0x{{ chunk.chunkCrc16Hex }}</td>
                  <td class="px-3 py-2.5 text-amber-300">0x{{ chunk.frameXorHex }}</td>
                  <td class="px-4 py-2.5 text-[11px] text-slate-400">{{ chunk.previewHex }}</td>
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
import { fleetApi } from '@/api/http';
import { buildOtaPackageChunks, buildSamplePacket } from '@/utils/protocol';
import type { DecodedCanResult, OtaPackageResult } from '@/types/iot';

const activeTab = ref<'can' | 'ota'>('can');
const hexInput = ref('');
const decoded = ref<DecodedCanResult | null>(null);

const otaUnit = ref<'DCU' | 'MCU' | 'BMS' | 'ECU'>('DCU');
const otaResult = ref<OtaPackageResult | null>(null);

const visibleChunks = computed(() => (otaResult.value ? otaResult.value.chunks.slice(0, 50) : []));

async function loadSample(kind: 'battery_and_tcu' | 'gnss_and_dcu' | 'corrupted_bcc') {
  hexInput.value = buildSamplePacket(kind);
  await runDecode();
}

async function runDecode() {
  decoded.value = await fleetApi.decodeCanPacket(hexInput.value);
}

function generateDemoFirmware() {
  const size = 2410; // Non-multiple of 256 to showcase trailing short chunk handling
  const raw = new Uint8Array(size);
  for (let i = 0; i < size; i++) {
    raw[i] = (i * 37 + 0x5a) & 0xff;
  }
  otaResult.value = buildOtaPackageChunks(`voltfleet_${otaUnit.value.toLowerCase()}_v2.5.1.bin`, otaUnit.value, raw);
}

function handleFileUpload(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const buffer = reader.result as ArrayBuffer;
    const raw = new Uint8Array(buffer);
    otaResult.value = buildOtaPackageChunks(file.name, otaUnit.value, raw);
  };
  reader.readAsArrayBuffer(file);
}

onMounted(async () => {
  await loadSample('battery_and_tcu');
  generateDemoFirmware();
});
</script>
