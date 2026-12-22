# VoltFleet Cloud — Smart E-Mobility IoT & Telematics Platform

An interactive, Western SaaS-grade **IoT Fleet Management & Vehicle Telematics Platform** built with **Vue 3 + TypeScript + Tailwind CSS + ECharts + Leaflet**.

Designed to showcase real-world connected e-mobility & smart hardware engineering: live GNSS fleet tracking, hysteresis-buffered geofencing, 32-byte Big-Endian 4G remote control over MQTT QoS 1, CAN 2.0B binary protocol decoding, and 256-byte OTA firmware slicing with dual Modbus CRC-16 checksums.

## Key Features

1. **Fleet Overview Dashboard**
   - Live KPI metrics (online ratio, average battery SOC, daily distance, 4G command ACK rate)
   - ECharts 7-day fleet mileage & ride session analytics + real-time BMS SOC distribution
   - Searchable, filterable shadow table auto-polled every 3 seconds
2. **Live Map & Geofencing**
   - Dark CartoDB + Leaflet map with smooth simulated e-bike movement & trailing GPS paths
   - Deep BMS (12S cell delta, voltage, current, MOS temp), MCU (speed, watts, cadence), and TCU (4G CSQ, GNSS satellites) inspector
   - Click-to-place circular geofences with **±5m Haversine hysteresis buffering** to prevent GPS drift alert storms
3. **4G Remote Command Console (MQTT QoS 1)**
   - Dispatch `Power ON/OFF`, `Arm/Disarm Lock`, `Find Vehicle`, and `Headlight Toggle`
   - Real-time byte-by-byte **32-byte Big-Endian packet inspector** (`0xFF` unchanged masks, 1-byte BCC XOR checksum, `0x0A` tail)
   - Demonstrates safety guards (rejecting `Arm Lock` when `ACC=ON`) and offline timeouts
4. **CAN 2.0B Decoder & OTA CRC-16 Lab**
   - Interactive binary CAN 2.0B parser supporting bitmask extraction (`(byte >> k) & 1`) and two's complement signed integers (negative temperatures & discharge current)
   - Upload any binary file or generate a sample firmware image to inspect **256-byte OTA frames**, per-chunk **Modbus CRC-16 (`0xA001`)**, frame XOR, and whole-file anti-brick CRC-16

## Zero-Backend Demo Architecture (Ready for Real Spring Boot / Node.js)

All views communicate via a standard **Axios** client (`src/api/http.ts`).
- **Demo Mode (default)**: Uses a custom Axios adapter backed by an in-browser simulation engine + `localStorage` persistence — zero cold-start latency, 100% free hosting on Cloudflare Pages / Vercel.
- **Production Mode**: Set `VITE_API_BASE_URL=https://your-api.example.com` in `.env` to point the exact same Axios layer directly at a Java Spring Boot / Node.js + EMQX + Kafka/RabbitMQ backend.

## Local Development

```bash
npm install
npm run dev
```

## Free Deployment (Cloudflare Pages / Vercel)

1. Push this folder to a GitHub repository.
2. In **Cloudflare Pages** (or **Vercel**), connect the repo with:
   - **Build command**: `npm run build`
   - **Output directory**: `dist`
3. Deploy — live HTTPS URL ready in ~30 seconds at **$0/month**.
