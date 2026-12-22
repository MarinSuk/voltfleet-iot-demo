# VoltFleet Cloud

An interactive **IoT Fleet Management & E-Mobility Telematics** web application built with **Vue 3, TypeScript, Tailwind CSS, ECharts, and Leaflet**.

**Live Demo**: [https://voltfleet-iot-demo.pages.dev](https://voltfleet-iot-demo.pages.dev)

## Overview

VoltFleet Cloud demonstrates end-to-end connected vehicle monitoring and device protocol workflows, including live fleet telemetry, geofencing, 4G remote command packet inspection, CAN 2.0B frame decoding, and OTA firmware chunking.

## Core Modules

- **Fleet Overview Dashboard**: Real-time KPI summary (online rate, average SOC, daily mileage, command ACK rate), 7-day mileage & SOC distribution charts (ECharts), and an auto-refreshing device shadow table with search and status filtering.
- **Live Map & Geofencing**: Interactive Leaflet map with simulated GNSS movement, trailing routes, BMS/MCU/TCU telemetry inspection, and circular geofences using ±5m Haversine hysteresis buffering to prevent GPS drift false alerts.
- **4G Remote Command Console**: Simulated MQTT QoS 1 remote controls (`Power ON/OFF`, `Arm/Disarm Lock`, `Find Vehicle`, `Headlight`) with a live 32-byte Big-Endian packet inspector, BCC XOR checksum verification, safety-interlock checks, and offline timeout handling.
- **CAN 2.0B Decoder & OTA Lab**: Interactive hex frame parser (bitmask & signed two's complement decoding) and a 256-byte OTA firmware slicer with per-frame and full-file Modbus CRC-16 checksums.

## Tech Stack

- **Frontend**: Vue 3, TypeScript, Vite, Vue Router, Tailwind CSS
- **Visualization**: ECharts, Leaflet, Lucide Icons
- **Data Layer**: Axios (runs with an in-browser mock adapter + `localStorage` persistence by default; supports switching to a real backend API via `VITE_API_BASE_URL`)

## Run Locally

```bash
npm install
npm run dev
```
