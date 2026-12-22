import type { CommandAction, DecodedCanResult, DecodedField, OtaChunkItem, OtaPackageResult } from '@/types/iot';

/**
 * Convert byte array to spaced or compact uppercase hex string.
 */
export function bytesToHex(bytes: Uint8Array, spaced = true): string {
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i++) {
    parts.push(bytes[i].toString(16).toUpperCase().padStart(2, '0'));
  }
  return spaced ? parts.join(' ') : parts.join('');
}

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/[^0-9a-fA-F]/g, '');
  if (clean.length % 2 !== 0) {
    throw new Error('Hex string must have an even number of characters.');
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

/**
 * Compute 1-byte BCC (Block Check Character / XOR checksum) over bytes[0..endExclusive-1].
 */
export function computeBccXor(bytes: Uint8Array, endExclusive = bytes.length): number {
  let xor = 0;
  for (let i = 0; i < endExclusive; i++) {
    xor ^= bytes[i];
  }
  return xor & 0xff;
}

/**
 * Build a 32-byte Big-Endian IoT remote control command frame (synthetic VoltFleet demo format):
 * [0]=0xAA Magic | [1]=0x01 Ver | [2]=0x10 Cmd | [3..4]=0x000C Len(12)
 * [5..8]=TerminalID (BE uint32) | [9..12]=TimestampSec (BE uint32)
 * [13]=Flag(0x00) | [14..17]=AckTime(0x00000000)
 * [18..21]=CAN ID (4B) | [22..29]=CAN Payload (8B, 0xFF = unchanged mask)
 * [30]=BCC XOR | [31]=0x0A Tail
 */
export function buildRemoteCommandFrame(
  terminalId: number,
  action: CommandAction,
  timestampMs = Date.now(),
  headlightTarget = true
): {
  bytes: Uint8Array;
  hexSpaced: string;
  canIdHex: string;
  bccHex: string;
  timestampSec: number;
} {
  const payload = new Uint8Array(32);
  const tsSec = Math.floor(timestampMs / 1000) >>> 0;
  const tid = terminalId >>> 0;

  // Header & length (12 bytes = 4B CAN ID + 8B Data)
  payload[0] = 0xaa;
  payload[1] = 0x01;
  payload[2] = 0x10;
  payload[3] = 0x00;
  payload[4] = 0x0c;

  // Terminal ID (Big-Endian uint32)
  payload[5] = (tid >>> 24) & 0xff;
  payload[6] = (tid >>> 16) & 0xff;
  payload[7] = (tid >>> 8) & 0xff;
  payload[8] = tid & 0xff;

  // Timestamp seconds (Big-Endian uint32 — also serves as Request Correlation ID)
  payload[9] = (tsSec >>> 24) & 0xff;
  payload[10] = (tsSec >>> 16) & 0xff;
  payload[11] = (tsSec >>> 8) & 0xff;
  payload[12] = tsSec & 0xff;

  // Flag & Ack timestamp
  payload[13] = 0x00;
  payload[14] = 0x00;
  payload[15] = 0x00;
  payload[16] = 0x00;
  payload[17] = 0x00;

  // Default synthetic CAN ID (18 01 A0 01 - Vehicle Control Unit) & 0xFF unchanged masks
  let canId = [0x18, 0x01, 0xa0, 0x01];
  const data = [0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff];

  switch (action) {
    case 'POWER_ON':
      data[5] = 0x01;
      break;
    case 'POWER_OFF':
      data[5] = 0x02;
      break;
    case 'ARM_LOCK':
      data[5] = 0x03;
      break;
    case 'DISARM_UNLOCK':
      data[5] = 0x04;
      break;
    case 'FIND_VEHICLE':
      data[5] = 0x05;
      break;
    case 'HEADLIGHT_TOGGLE':
      canId = [0x18, 0x01, 0xa0, 0x02];
      data[0] = headlightTarget ? 0x02 : 0x06;
      data[3] = 0x08; // Brightness 8/10
      data[4] = 0x01; // White LED
      data[5] = headlightTarget ? 0x05 : 0x06;
      data[7] = 0x02;
      break;
  }

  for (let i = 0; i < 4; i++) payload[18 + i] = canId[i];
  for (let i = 0; i < 8; i++) payload[22 + i] = data[i];

  // BCC XOR over bytes[0..29] + 0x0A tail
  const bcc = computeBccXor(payload, 30);
  payload[30] = bcc;
  payload[31] = 0x0a;

  return {
    bytes: payload,
    hexSpaced: bytesToHex(payload, true),
    canIdHex: canId.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(''),
    bccHex: bcc.toString(16).toUpperCase().padStart(2, '0'),
    timestampSec: tsSec,
  };
}

/**
 * Signed 8-bit two's complement (used for temperature -128..+127 °C)
 */
export function decodeSignedInt8(unsignedByte: number): number {
  return unsignedByte >= 128 ? unsignedByte - 256 : unsignedByte;
}

/**
 * Signed 16-bit two's complement (used for BMS current: + charging, - discharging)
 */
export function decodeSignedInt16(unsignedWord: number): number {
  return unsignedWord >= 32768 ? unsignedWord - 65536 : unsignedWord;
}

function readUint16BE(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset] << 8) | bytes[offset + 1]) >>> 0;
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

/**
 * Decode a complete uplink telemetry packet containing one or more 12-byte CAN 2.0B frames.
 */
export function decodeTelemetryPacket(hexInput: string): DecodedCanResult {
  try {
    const bytes = hexToBytes(hexInput);
    if (bytes.length < 32) {
      return {
        valid: false,
        error: `Packet too short (${bytes.length} bytes). Minimum valid frame is 32 bytes.`,
        frameHeader: {} as DecodedCanResult['frameHeader'],
        canFrames: [],
      };
    }

    const magic = `0x${bytes[0].toString(16).toUpperCase().padStart(2, '0')}`;
    const version = `0x${bytes[1].toString(16).toUpperCase().padStart(2, '0')}`;
    const command = `0x${bytes[2].toString(16).toUpperCase().padStart(2, '0')}`;
    const payloadBytes = readUint16BE(bytes, 3);
    const terminalId = readUint32BE(bytes, 5);
    const timestampUnix = readUint32BE(bytes, 9);
    const validity = bytes[13];
    const rideNumber = readUint32BE(bytes, 14);

    const bccExpectedNum = computeBccXor(bytes, bytes.length - 2);
    const bccActualNum = bytes[bytes.length - 2];
    const tailByteNum = bytes[bytes.length - 1];

    const payloadStart = 18;
    const payloadEnd = bytes.length - 2;
    const actualPayloadLen = payloadEnd - payloadStart;

    if (actualPayloadLen < 12 || actualPayloadLen % 12 !== 0) {
      return {
        valid: false,
        error: `CAN payload section length (${actualPayloadLen} bytes) must be a non-zero multiple of 12 bytes.`,
        frameHeader: {} as DecodedCanResult['frameHeader'],
        canFrames: [],
      };
    }

    const canFrames: DecodedCanResult['canFrames'] = [];
    for (let pos = payloadStart; pos < payloadEnd; pos += 12) {
      const canIdBytes = bytes.slice(pos, pos + 4);
      const canId = bytesToHex(canIdBytes, false);
      const data = bytes.slice(pos + 4, pos + 12);
      const rawDataHex = bytesToHex(data, true);

      let unit = 'UNKNOWN';
      let description = 'Unregistered Extended CAN 2.0B Frame';
      const fields: DecodedField[] = [];

      if (canId === '1802B001') {
        unit = 'BMS (Battery)';
        description = 'Real-time Voltage, Signed Current & State of Charge';
        const rawVolt = readUint16BE(data, 0);
        const rawCurr = readUint16BE(data, 2);
        const signedCurr = decodeSignedInt16(rawCurr);
        const soc = data[4];
        const tempRaw = data[5];
        const tempC = decodeSignedInt8(tempRaw);
        fields.push(
          {
            label: 'Pack Voltage',
            rawHex: bytesToHex(data.slice(0, 2)),
            value: `${(rawVolt / 100).toFixed(2)} V`,
            note: 'uint16 BE × 0.01V',
          },
          {
            label: 'Pack Current',
            rawHex: bytesToHex(data.slice(2, 4)),
            value: `${(signedCurr / 100).toFixed(2)} A (${signedCurr >= 0 ? 'Charging' : 'Discharging'})`,
            note: 'int16 two’s complement × 0.01A',
          },
          {
            label: 'State of Charge (SOC)',
            rawHex: bytesToHex(data.slice(4, 5)),
            value: `${soc}%`,
            note: soc > 100 ? 'Dirty value (>100% filtered)' : 'uint8 valid range 0–100',
          },
          {
            label: 'MOSFET Temp',
            rawHex: bytesToHex(data.slice(5, 6)),
            value: `${tempC} °C`,
            note: 'int8 two’s complement (-128..+127 °C)',
          }
        );
      } else if (canId === '1803C001') {
        unit = 'TCU (Telematics)';
        description = 'Signal Quality, Bitmask Flags & Odometer';
        const gpsSig = data[0];
        const cellSig = data[1];
        const statusByte = data[2];
        const bit0 = statusByte & 1;
        const bit1 = (statusByte >> 1) & 1;
        const bit2 = (statusByte >> 2) & 1;
        const bit3 = (statusByte >> 3) & 1;
        const fault = data[4];
        const odo = ((data[5] << 16) | (data[6] << 8) | data[7]) >>> 0;

        fields.push(
          {
            label: 'GNSS Signal / 4G CSQ',
            rawHex: bytesToHex(data.slice(0, 2)),
            value: `GPS ${gpsSig} / 4G ${cellSig}`,
            note: 'uint8 signal indices',
          },
          {
            label: 'Status Bitmask (8 flags)',
            rawHex: bytesToHex(data.slice(2, 3)),
            value: `0b${statusByte.toString(2).padStart(8, '0')} (ACC:${bit0}, Lock:${bit1}, Stand:${bit2}, Move:${bit3})`,
            note: 'Extracted via (byte >> k) & 1',
          },
          {
            label: 'Fault Flag',
            rawHex: bytesToHex(data.slice(4, 5)),
            value: fault === 0 ? '0 (Healthy)' : `${fault} (Alert)`,
            note: '0 = valid GPS fix',
          },
          {
            label: 'Total Odometer',
            rawHex: bytesToHex(data.slice(5, 8)),
            value: `${(odo / 10).toFixed(1)} km`,
            note: 'uint24 BE × 0.1 km',
          }
        );
      } else if (canId === '1803C002') {
        unit = 'TCU (GNSS High-Res)';
        description = 'High-Precision WGS-84 Coordinates (2s/frame)';
        const lonRaw = readUint32BE(data, 0);
        const latRaw = readUint32BE(data, 4);
        // Handle western/southern offsets in signed 32-bit for international coords
        const lonSigned = lonRaw > 0x7fffffff ? lonRaw - 0x100000000 : lonRaw;
        const latSigned = latRaw > 0x7fffffff ? latRaw - 0x100000000 : latRaw;
        fields.push(
          {
            label: 'Longitude (WGS-84)',
            rawHex: bytesToHex(data.slice(0, 4)),
            value: `${(lonSigned / 1_000_000).toFixed(6)}°`,
            note: 'int32 BE ÷ 1,000,000',
          },
          {
            label: 'Latitude (WGS-84)',
            rawHex: bytesToHex(data.slice(4, 8)),
            value: `${(latSigned / 1_000_000).toFixed(6)}°`,
            note: 'int32 BE ÷ 1,000,000',
          }
        );
      } else if (canId === '1804D001') {
        unit = 'DCU (Dashboard)';
        description = 'Speed, Voltage, Current & Ambient Temp';
        const speed = data[0];
        const battBars = data[1];
        const volt = readUint16BE(data, 2);
        const curr = decodeSignedInt16(readUint16BE(data, 4));
        const soc = data[6];
        const temp = decodeSignedInt8(data[7]);
        fields.push(
          { label: 'Speed', rawHex: bytesToHex(data.slice(0, 1)), value: `${speed} km/h`, note: 'uint8' },
          { label: 'Battery Bars / SOC', rawHex: bytesToHex(data.slice(1, 2)), value: `${battBars} bars / ${soc}%`, note: 'uint8' },
          { label: 'Bus Voltage / Current', rawHex: bytesToHex(data.slice(2, 6)), value: `${(volt / 10).toFixed(1)} V / ${(curr / 10).toFixed(1)} A`, note: 'uint16 & int16 BE' },
          { label: 'Dashboard Temp', rawHex: bytesToHex(data.slice(7, 8)), value: `${temp} °C`, note: 'int8 two’s complement' }
        );
      } else {
        fields.push({
          label: 'Raw 8-Byte Payload',
          rawHex: rawDataHex,
          value: `${data.length} bytes`,
          note: 'Generic passthrough frame',
        });
      }

      canFrames.push({
        canId,
        unit,
        description,
        rawDataHex,
        fields,
      });
    }

    return {
      valid: true,
      frameHeader: {
        magic,
        version,
        command,
        payloadBytes,
        terminalId,
        timestampUnix,
        timestampIso: new Date(timestampUnix * 1000).toISOString(),
        validity,
        rideNumber,
        bccExpected: bccExpectedNum.toString(16).toUpperCase().padStart(2, '0'),
        bccActual: bccActualNum.toString(16).toUpperCase().padStart(2, '0'),
        bccValid: bccExpectedNum === bccActualNum,
        tailByte: `0x${tailByteNum.toString(16).toUpperCase().padStart(2, '0')}`,
      },
      canFrames,
    };
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : 'Failed to parse hexadecimal packet.',
      frameHeader: {} as DecodedCanResult['frameHeader'],
      canFrames: [],
    };
  }
}

/**
 * Sample realistic uplink CAN packets for the interactive decoder lab.
 */
export function buildSamplePacket(kind: 'battery_and_tcu' | 'gnss_and_dcu' | 'corrupted_bcc'): string {
  const ts = Math.floor(Date.now() / 1000) >>> 0;
  const tid = 0x1a2b3c4d;
  const ride = 0x00001a4f;

  const canBlocks: Uint8Array[] = [];
  if (kind === 'battery_and_tcu' || kind === 'corrupted_bcc') {
    // BMS 1802B001: 53.60V (0x14F0), -12.40A discharging (-1240 => 0xFB28), SOC 78% (0x4E), MOS Temp -4°C (0xFC)
    canBlocks.push(
      new Uint8Array([0x18, 0x02, 0xb0, 0x01, 0x14, 0xf0, 0xfb, 0x28, 0x4e, 0xfc, 0x00, 0x00])
    );
    // TCU 1803C001: GPS 14, 4G 27, Status 0b00001001 (ACC=1, Move=1), Status2 0, Fault 0, Odo 1284.5km (12845 = 0x00322D)
    canBlocks.push(
      new Uint8Array([0x18, 0x03, 0xc0, 0x01, 0x0e, 0x1b, 0x09, 0x00, 0x00, 0x00, 0x32, 0x2d])
    );
  } else {
    // GNSS 1803C002: Amsterdam (4.904100°, 52.367600°)
    const lon = 4904100;
    const lat = 52367600;
    canBlocks.push(
      new Uint8Array([
        0x18,
        0x03,
        0xc0,
        0x02,
        (lon >>> 24) & 0xff,
        (lon >>> 16) & 0xff,
        (lon >>> 8) & 0xff,
        lon & 0xff,
        (lat >>> 24) & 0xff,
        (lat >>> 16) & 0xff,
        (lat >>> 8) & 0xff,
        lat & 0xff,
      ])
    );
    // DCU 1804D001: 24 km/h, 4 bars, 52.8V (528=0x0210), -8.5A (-85=0xFFAB), 82% SOC, 21°C
    canBlocks.push(
      new Uint8Array([0x18, 0x04, 0xd0, 0x01, 0x18, 0x04, 0x02, 0x10, 0xff, 0xab, 0x52, 0x15])
    );
  }

  const dataSize = canBlocks.length * 12;
  const totalLen = 18 + dataSize + 2;
  const frame = new Uint8Array(totalLen);
  frame[0] = 0xaa;
  frame[1] = 0x01;
  frame[2] = 0x20;
  frame[3] = (dataSize >>> 8) & 0xff;
  frame[4] = dataSize & 0xff;
  frame[5] = (tid >>> 24) & 0xff;
  frame[6] = (tid >>> 16) & 0xff;
  frame[7] = (tid >>> 8) & 0xff;
  frame[8] = tid & 0xff;
  frame[9] = (ts >>> 24) & 0xff;
  frame[10] = (ts >>> 16) & 0xff;
  frame[11] = (ts >>> 8) & 0xff;
  frame[12] = ts & 0xff;
  frame[13] = 0x00;
  frame[14] = (ride >>> 24) & 0xff;
  frame[15] = (ride >>> 16) & 0xff;
  frame[16] = (ride >>> 8) & 0xff;
  frame[17] = ride & 0xff;

  canBlocks.forEach((blk, idx) => {
    frame.set(blk, 18 + idx * 12);
  });

  const bcc = computeBccXor(frame, totalLen - 2);
  frame[totalLen - 2] = kind === 'corrupted_bcc' ? (bcc ^ 0xff) & 0xff : bcc;
  frame[totalLen - 1] = 0x0a;

  return bytesToHex(frame, true);
}

/**
 * Standard Modbus CRC-16 (Polynomial 0xA001, Init 0xFFFF)
 */
export function computeModbusCrc16(bytes: Uint8Array): number {
  let crc = 0xffff;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i] & 0xff;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x0001) !== 0) {
        crc = (crc >>> 1) ^ 0xa001;
      } else {
        crc = crc >>> 1;
      }
    }
  }
  return crc & 0xffff;
}

/**
 * Slice a binary firmware image into 256-byte BLE/CAN OTA frames with
 * per-chunk Modbus CRC-16 + frame XOR + 0x0A tail + whole-file CRC-16.
 */
export function buildOtaPackageChunks(
  firmwareName: string,
  targetUnit: 'DCU' | 'MCU' | 'BMS' | 'ECU',
  rawBytes: Uint8Array,
  chunkSize = 256
): OtaPackageResult {
  const unitByteMap: Record<typeof targetUnit, number> = {
    MCU: 0x11,
    DCU: 0x12,
    BMS: 0x13,
    ECU: 0x14,
  };

  const fullCrc = computeModbusCrc16(rawBytes);
  const totalChunks = Math.max(1, Math.ceil(rawBytes.length / chunkSize));
  const chunks: OtaChunkItem[] = [];

  for (let i = 0; i < totalChunks; i++) {
    const start = i * chunkSize;
    const slice = rawBytes.slice(start, Math.min(start + chunkSize, rawBytes.length));
    const frameLen = slice.length + 19;
    const frame = new Uint8Array(frameLen);

    frame[0] = 0x55;
    frame[1] = unitByteMap[targetUnit];
    frame[2] = 0xfe;
    frame[3] = 0x01;
    const dataLenField = frameLen - 8;
    frame[4] = (dataLenField >>> 8) & 0xff;
    frame[5] = dataLenField & 0xff;
    frame[6] = 0x00;
    frame[7] = 0x00;
    // "VFOTA" synthetic demo ASCII signature
    frame[8] = 0x56;
    frame[9] = 0x46;
    frame[10] = 0x4f;
    frame[11] = 0x54;
    frame[12] = 0x41;
    // 2-byte Big-Endian chunk sequence number
    frame[13] = (i >>> 8) & 0xff;
    frame[14] = i & 0xff;

    frame.set(slice, 15);

    const chunkCrc = computeModbusCrc16(slice);
    frame[frameLen - 4] = chunkCrc & 0xff; // Low byte
    frame[frameLen - 3] = (chunkCrc >>> 8) & 0xff; // High byte
    const frameXor = computeBccXor(frame, frameLen - 2);
    frame[frameLen - 2] = frameXor;
    frame[frameLen - 1] = 0x0a;

    const headPreview = bytesToHex(frame.slice(0, Math.min(18, frame.length)), true);
    const tailPreview = bytesToHex(frame.slice(Math.max(0, frame.length - 6)), true);

    chunks.push({
      index: i,
      offset: start,
      payloadLength: slice.length,
      frameLength: frameLen,
      chunkCrc16Hex: chunkCrc.toString(16).toUpperCase().padStart(4, '0'),
      frameXorHex: frameXor.toString(16).toUpperCase().padStart(2, '0'),
      previewHex: `${headPreview} ... ${tailPreview}`,
    });
  }

  return {
    firmwareName,
    targetUnit,
    totalBytes: rawBytes.length,
    chunkSize,
    totalChunks,
    fullFileCrc16Hex: fullCrc.toString(16).toUpperCase().padStart(4, '0'),
    chunks,
  };
}

/**
 * Haversine great-circle distance in meters.
 */
export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6378137;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
