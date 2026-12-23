import { PinSpec, PinKey, BoardType } from '../types';

export const ESP8266_PIN_SPECS: PinSpec[] = [
  {
    pinKey: 'D1',
    gpio: 5,
    defaultName: 'ไฟเพดานห้องนั่งเล่น',
    defaultRoom: 'ห้องนั่งเล่น',
    defaultMode: 'OUTPUT',
    defaultLogic: 'ACTIVE_LOW',
    defaultWattage: 24,
    defaultIcon: 'ceiling',
    safetyTier: 'SAFE',
    supportsPwm: true,
    bootBehavior: 'ไม่มีสัญญาณกระพริบตอนบูต (เสถียรที่สุด)',
    recommendation: 'แนะนำให้ต่อรีเลย์หลักหรือไฟห้องสำคัญ',
    sortOrder: 1,
    boardSide: 'right',
    boardRow: 2,
  },
  {
    pinKey: 'D2',
    gpio: 4,
    defaultName: 'ไฟเส้น LED ห้องนั่งเล่น',
    defaultRoom: 'ห้องนั่งเล่น',
    defaultMode: 'PWM',
    defaultLogic: 'ACTIVE_HIGH',
    defaultWattage: 18,
    defaultIcon: 'strip',
    safetyTier: 'SAFE',
    supportsPwm: true,
    bootBehavior: 'ไม่มีสัญญาณกระพริบตอนบูต (รองรับ PWM)',
    recommendation: 'เหมาะสำหรับรีเลย์หลักหรือหรี่ไฟ LED MOSFET',
    sortOrder: 2,
    boardSide: 'right',
    boardRow: 3,
  },
  {
    pinKey: 'D5',
    gpio: 14,
    defaultName: 'ไฟห้องนอนใหญ่',
    defaultRoom: 'ห้องนอน',
    defaultMode: 'OUTPUT',
    defaultLogic: 'ACTIVE_LOW',
    defaultWattage: 18,
    defaultIcon: 'bulb',
    safetyTier: 'SAFE',
    supportsPwm: true,
    bootBehavior: 'HIGH ชั่วครู่สั้นมากตอนบูต (ปลอดภัย)',
    recommendation: 'เหมาะสำหรับไฟห้องนอน พัดลม หรือรีเลย์ทั่วไป',
    sortOrder: 3,
    boardSide: 'right',
    boardRow: 6,
  },
  {
    pinKey: 'D6',
    gpio: 12,
    defaultName: 'ไฟห้องครัว',
    defaultRoom: 'ห้องครัว',
    defaultMode: 'OUTPUT',
    defaultLogic: 'ACTIVE_LOW',
    defaultWattage: 20,
    defaultIcon: 'ceiling',
    safetyTier: 'SAFE',
    supportsPwm: true,
    bootBehavior: 'HIGH ชั่วครู่สั้นมากตอนบูต (ปลอดภัย)',
    recommendation: 'เหมาะสำหรับไฟครัว ปั๊มน้ำ หรือรีเลย์ช่อง 4',
    sortOrder: 4,
    boardSide: 'right',
    boardRow: 7,
  },
  {
    pinKey: 'D7',
    gpio: 13,
    defaultName: 'ไฟหน้าบ้าน / รั้ว',
    defaultRoom: 'ภายนอก',
    defaultMode: 'OUTPUT',
    defaultLogic: 'ACTIVE_LOW',
    defaultWattage: 30,
    defaultIcon: 'outdoor',
    safetyTier: 'SAFE',
    supportsPwm: true,
    bootBehavior: 'HIGH ชั่วครู่สั้นมากตอนบูต (ปลอดภัย)',
    recommendation: 'เหมาะสำหรับไฟส่องสว่างภายนอกและตั้งเวลาอัตโนมัติ',
    sortOrder: 5,
    boardSide: 'right',
    boardRow: 8,
  },
  {
    pinKey: 'D0',
    gpio: 16,
    defaultName: 'ไฟโรงจอดรถ',
    defaultRoom: 'ภายนอก',
    defaultMode: 'OUTPUT',
    defaultLogic: 'ACTIVE_LOW',
    defaultWattage: 24,
    defaultIcon: 'outdoor',
    safetyTier: 'CAUTION',
    supportsPwm: false,
    bootBehavior: 'ดึงค่า HIGH ตอนบูต · ไม่รองรับ PWM / Interrupt',
    recommendation: 'ใช้เปิด-ปิดรีเลย์ได้อย่างเดียว ไม่ควรตั้งโหมดหรี่ไฟ',
    sortOrder: 6,
    boardSide: 'right',
    boardRow: 1,
  },
  {
    pinKey: 'D3',
    gpio: 0,
    defaultName: 'ไฟทางเดินชั้น 1',
    defaultRoom: 'ทั่วไป',
    defaultMode: 'OUTPUT',
    defaultLogic: 'ACTIVE_LOW',
    defaultWattage: 12,
    defaultIcon: 'bulb',
    safetyTier: 'CAUTION',
    supportsPwm: true,
    bootBehavior: 'ต้องเป็น HIGH ตอนบูต (หากต่อลง GND จะเข้า Flash Mode)',
    recommendation: 'ใช้โมดูลรีเลย์ Optocoupler เพื่อกันดึงขาลง LOW ตอนเปิดเครื่อง',
    sortOrder: 7,
    boardSide: 'right',
    boardRow: 4,
  },
  {
    pinKey: 'D4',
    gpio: 2,
    defaultName: 'ไฟสถานะบอร์ด / ไฟหัวเตียง',
    defaultRoom: 'ห้องนอน',
    defaultMode: 'OUTPUT',
    defaultLogic: 'ACTIVE_LOW',
    defaultWattage: 9,
    defaultIcon: 'bulb',
    safetyTier: 'CAUTION',
    supportsPwm: true,
    bootBehavior: 'ต่อกับ LED บนบอร์ด (Active LOW) · ต้องเป็น HIGH ตอนบูต',
    recommendation: 'เหมาะสำหรับทดสอบโค้ดหรือไฟโหลดเบาที่ไม่ดึงขาตอนเปิดเครื่อง',
    sortOrder: 8,
    boardSide: 'right',
    boardRow: 5,
  },
  {
    pinKey: 'D8',
    gpio: 15,
    defaultName: 'พัดลมระบายอากาศ',
    defaultRoom: 'ห้องครัว',
    defaultMode: 'OUTPUT',
    defaultLogic: 'ACTIVE_HIGH',
    defaultWattage: 45,
    defaultIcon: 'fan',
    safetyTier: 'CAUTION',
    supportsPwm: true,
    bootBehavior: 'มี Pull-down ลง GND · บูตไม่ผ่านหากขาถูกดึง HIGH',
    recommendation: 'แนะนำใช้โหมด Active HIGH (MOSFET หรือรีเลย์ Active HIGH)',
    sortOrder: 9,
    boardSide: 'right',
    boardRow: 9,
  },
  {
    pinKey: 'RX',
    gpio: 3,
    defaultName: 'ไฟสวนหลังบ้าน (RX)',
    defaultRoom: 'ภายนอก',
    defaultMode: 'DISABLED',
    defaultLogic: 'ACTIVE_LOW',
    defaultWattage: 15,
    defaultIcon: 'outdoor',
    safetyTier: 'SERIAL',
    supportsPwm: true,
    bootBehavior: 'ขา UART0 RX · HIGH ตอนบูต (ต้องปิด Serial ในโค้ด)',
    recommendation: 'เปิดใช้เมื่อจำเป็นต้องใช้ครบ 11 ขาและไม่อ่านค่า Serial Monitor',
    sortOrder: 10,
    boardSide: 'right',
    boardRow: 10,
  },
  {
    pinKey: 'TX',
    gpio: 1,
    defaultName: 'เต้ารับอัจฉริยะ (TX)',
    defaultRoom: 'ทั่วไป',
    defaultMode: 'DISABLED',
    defaultLogic: 'ACTIVE_LOW',
    defaultWattage: 60,
    defaultIcon: 'socket',
    safetyTier: 'SERIAL',
    supportsPwm: true,
    bootBehavior: 'ขา UART0 TX · ส่งข้อมูล Boot Log ตอนเปิดเครื่อง',
    recommendation: 'ไม่ควรใช้กับโหลดสำคัญเพราะอาจกระพริบช่วงเปิดเครื่อง 0.2 วินาที',
    sortOrder: 11,
    boardSide: 'right',
    boardRow: 11,
  },
  {
    pinKey: 'A0',
    gpio: 17,
    defaultName: 'เซนเซอร์แสง LDR / แรงดันไฟ',
    defaultRoom: 'ภายนอก',
    defaultMode: 'INPUT_ADC',
    defaultLogic: 'ACTIVE_HIGH',
    defaultWattage: 0,
    defaultIcon: 'sensor',
    safetyTier: 'ANALOG',
    supportsPwm: false,
    bootBehavior: 'รับแรงดันอินพุต Analog เท่านั้น (NodeMCU 0–3.3V)',
    recommendation: 'ใช้อ่านค่าความสว่างเพื่อช่วยตัดสินใจเปิดไฟอัตโนมัติ (0–1024)',
    sortOrder: 12,
    boardSide: 'left',
    boardRow: 1,
  },
];

export const PIN_SPEC_MAP: Record<PinKey, PinSpec> = ESP8266_PIN_SPECS.reduce(
  (acc, spec) => {
    acc[spec.pinKey] = spec;
    return acc;
  },
  {} as Record<PinKey, PinSpec>
);

export const ROOM_OPTIONS = [
  'ห้องนั่งเล่น',
  'ห้องนอน',
  'ห้องครัว',
  'ภายนอก',
  'ทั่วไป',
];

export const BOARD_LABELS: Record<BoardType, string> = {
  nodemcu_v2: 'NodeMCU v2 (Amica · ESP-12E)',
  nodemcu_v3: 'NodeMCU v3 (LoLin · ESP-12E)',
  wemos_d1_mini: 'Wemos D1 Mini (ESP8266)',
  esp12f: 'ESP-12F Standalone Module',
};

export const SAFETY_LABELS: Record<string, string> = {
  SAFE: 'เสถียร (แนะนำ)',
  CAUTION: 'ระวังตอนบูต',
  SERIAL: 'ขา Serial',
  ANALOG: 'รับค่า Analog',
};

export const DAY_LABELS_SHORT = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];

export function getWifiQualityLabel(rssi: number): string {
  if (rssi >= -60) return 'สัญญาณดีมาก';
  if (rssi >= -70) return 'สัญญาณดี';
  if (rssi >= -80) return 'สัญญาณปานกลาง';
  return 'สัญญาณอ่อน';
}

// บอร์ดส่ง Heartbeat ทุก 60 วินาที → หากเงียบเกิน 180 วินาทีถือว่าออฟไลน์
export const DEVICE_ONLINE_TIMEOUT_MS = 180_000;

export function getLastSeenMillis(
  lastSeenAt?: { toMillis?: () => number; seconds?: number } | null
): number | null {
  if (!lastSeenAt) return null;
  if (typeof lastSeenAt.toMillis === 'function') return lastSeenAt.toMillis();
  if (typeof lastSeenAt.seconds === 'number') return lastSeenAt.seconds * 1000;
  return null;
}

export function isDeviceActuallyOnline(
  device: {
    isOnline?: boolean;
    ipAddress?: string;
    lastSeenAt?: { toMillis?: () => number; seconds?: number } | null;
  },
  nowMs = Date.now()
): boolean {
  if (!device.isOnline) return false;
  if (!device.ipAddress || device.ipAddress === '-') return false;
  const seenMs = getLastSeenMillis(device.lastSeenAt);
  if (seenMs === null) return false;
  return nowMs - seenMs <= DEVICE_ONLINE_TIMEOUT_MS;
}

export function formatLastSeenLabel(
  lastSeenAt?: { toMillis?: () => number; seconds?: number } | null,
  ipAddress?: string,
  nowMs = Date.now()
): string {
  if (!ipAddress || ipAddress === '-') return 'ยังไม่เคยเชื่อมต่อบอร์ดจริง';
  const seenMs = getLastSeenMillis(lastSeenAt);
  if (seenMs === null) return 'ไม่ทราบเวลาล่าสุด';
  const diffSec = Math.max(0, Math.floor((nowMs - seenMs) / 1000));
  if (diffSec < 60) return `${diffSec} วินาทีที่แล้ว`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} นาทีที่แล้ว`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} ชม. ที่แล้ว`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay} วันที่แล้ว`;
}

