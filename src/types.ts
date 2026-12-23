import { Timestamp } from 'firebase/firestore';

export type BoardType = 'nodemcu_v2' | 'nodemcu_v3' | 'wemos_d1_mini' | 'esp12f';

export type PinKey =
  | 'D0'
  | 'D1'
  | 'D2'
  | 'D3'
  | 'D4'
  | 'D5'
  | 'D6'
  | 'D7'
  | 'D8'
  | 'RX'
  | 'TX'
  | 'A0';

export type ControllablePinKey = Exclude<PinKey, 'A0'>;
export type SchedulePinKey = ControllablePinKey | 'ALL';

export type PinMode = 'OUTPUT' | 'PWM' | 'INPUT_ADC' | 'DISABLED';
export type ActiveLogic = 'ACTIVE_LOW' | 'ACTIVE_HIGH';
export type BootState = 'OFF' | 'ON' | 'RESTORE';
export type SafetyTier = 'SAFE' | 'CAUTION' | 'SERIAL' | 'ANALOG';
export type IconType =
  | 'bulb'
  | 'ceiling'
  | 'strip'
  | 'outdoor'
  | 'fan'
  | 'socket'
  | 'pump'
  | 'sensor';

export type LogAction =
  | 'ON'
  | 'OFF'
  | 'PWM'
  | 'CONFIG'
  | 'SCENE'
  | 'SCHEDULE'
  | 'LOCK'
  | 'UNLOCK'
  | 'MASTER_ON'
  | 'MASTER_OFF';

export type LogSource = 'web' | 'schedule' | 'scene' | 'device';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  electricityRate: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type ThermostatMode = 'OFF' | 'COOL' | 'HEAT' | 'AUTO';

export interface ThermostatConfig {
  enabled: boolean;
  mode: ThermostatMode;
  fanPinKey: ControllablePinKey;
  heaterPinKey: ControllablePinKey;
  coolOnC: number;
  coolOffC: number;
  heatOnC: number;
  heatOffC: number;
  minSwitchSec: number;
  maxTempAlarmC: number;
  minTempAlarmC: number;
  failSafeOff: boolean;
  humHighFanOn: boolean;
  humOnPct: number;
  humOffPct: number;
}

export const DEFAULT_THERMOSTAT_CONFIG: ThermostatConfig = {
  enabled: false,
  mode: 'AUTO',
  fanPinKey: 'D8',
  heaterPinKey: 'D7',
  coolOnC: 30,
  coolOffC: 28,
  heatOnC: 22,
  heatOffC: 24,
  minSwitchSec: 15,
  maxTempAlarmC: 40,
  minTempAlarmC: 15,
  failSafeOff: true,
  humHighFanOn: false,
  humOnPct: 75,
  humOffPct: 65,
};

export interface Device {
  id: string;
  ownerId: string;
  name: string;
  location: string;
  boardType: BoardType;
  ipAddress: string;
  wifiRssi: number;
  firmwareVersion: string;
  isOnline: boolean;
  adcValue: number;
  temperatureC?: number;
  humidityPct?: number;
  dhtPinKey?: 'NONE' | 'D0' | 'D1' | 'D2' | 'D3' | 'D4' | 'D5' | 'D6' | 'D7' | 'D8';
  thermostat?: ThermostatConfig;
  notes: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  lastSeenAt?: Timestamp | null;
}

export interface PinChannel {
  id: string;
  ownerId: string;
  deviceId: string;
  pinKey: PinKey;
  gpio: number;
  name: string;
  room: string;
  mode: PinMode;
  activeLogic: ActiveLogic;
  bootState: BootState;
  state: boolean;
  brightness: number;
  wattage: number;
  locked: boolean;
  safetyTier: SafetyTier;
  iconType: IconType;
  sortOrder: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ScheduleRule {
  id: string;
  ownerId: string;
  deviceId: string;
  title: string;
  pinKey: SchedulePinKey;
  action: 'ON' | 'OFF' | 'PWM';
  brightness: number;
  hour: number;
  minute: number;
  days: number[];
  enabled: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface LightingScene {
  id: string;
  ownerId: string;
  deviceId: string;
  name: string;
  description: string;
  presetType: 'custom' | 'home' | 'sleep' | 'away' | 'night';
  targetStates: Partial<Record<ControllablePinKey, boolean>>;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ActivityLog {
  id: string;
  ownerId: string;
  deviceId: string;
  pinKey: string;
  pinName: string;
  action: LogAction;
  source: LogSource;
  previousValue: string;
  newValue: string;
  note: string;
  createdAt?: Timestamp | null;
}

export type ActiveTab =
  | 'dashboard'
  | 'thermostat'
  | 'pins'
  | 'schedules'
  | 'history'
  | 'firmware'
  | 'devices';

export interface PinSpec {
  pinKey: PinKey;
  gpio: number;
  defaultName: string;
  defaultRoom: string;
  defaultMode: PinMode;
  defaultLogic: ActiveLogic;
  defaultWattage: number;
  defaultIcon: IconType;
  safetyTier: SafetyTier;
  supportsPwm: boolean;
  bootBehavior: string;
  recommendation: string;
  sortOrder: number;
  boardSide: 'left' | 'right';
  boardRow: number;
}
