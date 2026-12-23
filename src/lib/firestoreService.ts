import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  deleteDoc,
  where,
  writeBatch,
  onSnapshot,
  Unsubscribe,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  ActivityLog,
  BoardType,
  ControllablePinKey,
  Device,
  IconType,
  LightingScene,
  LogAction,
  LogSource,
  PinChannel,
  PinMode,
  ActiveLogic,
  BootState,
  SchedulePinKey,
  ScheduleRule,
  ThermostatConfig,
  UserProfile,
} from '../types';
import { ESP8266_PIN_SPECS } from './esp8266Pins';

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'item';
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return sanitizeId(`${prefix}_${Date.now()}_${rand}`);
}

// ---------- User Profile ----------
export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const payload = {
      uid: user.uid,
      displayName: (user.displayName || user.email?.split('@')[0] || 'ผู้ใช้').slice(0, 100),
      email: (user.email || 'user@example.com').slice(0, 200),
      electricityRate: 4.5,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      uid: payload.uid,
      displayName: payload.displayName,
      email: payload.email,
      electricityRate: payload.electricityRate,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateElectricityRate(uid: string, rate: number): Promise<void> {
  const safeRate = Math.min(50, Math.max(0, Number(rate) || 0));
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      electricityRate: safeRate,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------- Devices ----------
export function subscribeDevices(
  uid: string,
  onData: (devices: Device[]) => void
): Unsubscribe {
  const path = 'devices';
  const q = query(
    collection(db, path),
    where('ownerId', '==', uid),
    limit(20)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Device[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Device, 'id'>),
      }));
      list.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'th'));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createDeviceWithAllPins(
  uid: string,
  input: {
    name: string;
    location: string;
    boardType: BoardType;
    notes?: string;
  }
): Promise<string> {
  const deviceId = makeDocId('esp');
  const devicePath = `devices/${deviceId}`;

  try {
    // 1. Create parent device first so Master Gate rules (`isDeviceOwner`) see it on subcollection batch
    await setDoc(doc(db, 'devices', deviceId), {
      ownerId: uid,
      name: input.name.trim().slice(0, 80) || 'ESP8266 บอร์ดหลัก',
      location: input.location.trim().slice(0, 80),
      boardType: input.boardType,
      ipAddress: '-',
      wifiRssi: -100,
      firmwareVersion: '1.2.0',
      isOnline: false,
      adcValue: 0,
      notes: (input.notes || '').trim().slice(0, 300),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      lastSeenAt: serverTimestamp(),
    });

    // 2. Batch create all 12 ESP8266 pins + starter scenes + welcome log
    const batch = writeBatch(db);

    for (const spec of ESP8266_PIN_SPECS) {
      const pinRef = doc(db, 'devices', deviceId, 'pins', spec.pinKey);
      batch.set(pinRef, {
        ownerId: uid,
        deviceId,
        pinKey: spec.pinKey,
        gpio: spec.gpio,
        name: spec.defaultName,
        room: spec.defaultRoom,
        mode: spec.defaultMode,
        activeLogic: spec.defaultLogic,
        bootState: 'OFF',
        state: false,
        brightness: spec.defaultMode === 'PWM' ? 75 : 100,
        wattage: spec.defaultWattage,
        locked: false,
        safetyTier: spec.safetyTier,
        iconType: spec.defaultIcon,
        sortOrder: spec.sortOrder,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const defaultScenes: Array<{
      id: string;
      name: string;
      description: string;
      presetType: LightingScene['presetType'];
      targetStates: Partial<Record<ControllablePinKey, boolean>>;
    }> = [
      {
        id: 'scene_home',
        name: 'กลับถึงบ้าน',
        description: 'เปิดไฟห้องนั่งเล่น ห้องครัว และไฟหน้าบ้านต้อนรับ',
        presetType: 'home',
        targetStates: { D1: true, D2: true, D6: true, D7: true },
      },
      {
        id: 'scene_sleep',
        name: 'เข้านอน',
        description: 'ปิดไฟหลักทั้งหมด เหลือเพียงไฟหัวเตียงและไฟหน้าบ้าน',
        presetType: 'sleep',
        targetStates: { D0: false, D1: false, D2: false, D3: false, D4: true, D5: false, D6: false, D7: true, D8: false },
      },
      {
        id: 'scene_away',
        name: 'ออกจากบ้าน',
        description: 'ปิดไฟและเครื่องใช้ทุกขาเพื่อความปลอดภัยและประหยัดไฟ',
        presetType: 'away',
        targetStates: { D0: false, D1: false, D2: false, D3: false, D4: false, D5: false, D6: false, D7: false, D8: false },
      },
    ];

    for (const sc of defaultScenes) {
      batch.set(doc(db, 'devices', deviceId, 'scenes', sc.id), {
        ownerId: uid,
        deviceId,
        name: sc.name,
        description: sc.description,
        presetType: sc.presetType,
        targetStates: sc.targetStates,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const schedRef = doc(db, 'devices', deviceId, 'schedules', 'sched_outdoor_on');
    batch.set(schedRef, {
      ownerId: uid,
      deviceId,
      title: 'เปิดไฟหน้าบ้านอัตโนมัติ',
      pinKey: 'D7',
      action: 'ON',
      brightness: 100,
      hour: 18,
      minute: 30,
      days: [0, 1, 2, 3, 4, 5, 6],
      enabled: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const schedOffRef = doc(db, 'devices', deviceId, 'schedules', 'sched_outdoor_off');
    batch.set(schedOffRef, {
      ownerId: uid,
      deviceId,
      title: 'ปิดไฟหน้าบ้านตอนเช้า',
      pinKey: 'D7',
      action: 'OFF',
      brightness: 0,
      hour: 6,
      minute: 0,
      days: [0, 1, 2, 3, 4, 5, 6],
      enabled: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const logRef = doc(db, 'devices', deviceId, 'logs', makeDocId('log'));
    batch.set(logRef, {
      ownerId: uid,
      deviceId,
      pinKey: 'ALL',
      pinName: 'เริ่มต้นระบบ 12 ขา',
      action: 'CONFIG',
      source: 'web',
      previousValue: '-',
      newValue: 'READY',
      note: `เพิ่มบอร์ด ${input.name.trim().slice(0, 60)} พร้อมขา GPIO ครบทุกขา`,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return deviceId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, devicePath);
  }
}

export async function updateDeviceInfo(
  deviceId: string,
  input: { name: string; location: string; boardType: BoardType; notes: string }
): Promise<void> {
  const path = `devices/${deviceId}`;
  try {
    await updateDoc(doc(db, 'devices', deviceId), {
      name: input.name.trim().slice(0, 80) || 'ESP8266',
      location: input.location.trim().slice(0, 80),
      boardType: input.boardType,
      notes: input.notes.trim().slice(0, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateDeviceDhtPin(
  uid: string,
  deviceId: string,
  pins: PinChannel[],
  dhtPinKey: NonNullable<Device['dhtPinKey']>
): Promise<void> {
  const path = `devices/${deviceId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'devices', deviceId), {
      dhtPinKey,
      updatedAt: serverTimestamp(),
    });

    if (dhtPinKey !== 'NONE') {
      const targetPin = pins.find((p) => p.pinKey === dhtPinKey);
      if (targetPin) {
        batch.update(doc(db, 'devices', deviceId, 'pins', targetPin.id), {
          name: 'เซนเซอร์ DHT22 (อุณหภูมิ/ความชื้น)',
          mode: 'DISABLED',
          iconType: 'sensor',
          state: false,
          brightness: 0,
          wattage: 0,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'devices', deviceId, 'logs', makeDocId('log')), {
          ownerId: uid,
          deviceId,
          pinKey: targetPin.pinKey,
          pinName: 'เซนเซอร์ DHT22',
          action: 'CONFIG',
          source: 'web',
          previousValue: targetPin.mode,
          newValue: 'DHT22',
          note: `จองขา ${targetPin.pinKey} สำหรับเซนเซอร์ DHT22 และปิดสวิตช์รีเลย์`.slice(0, 160),
          createdAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveThermostatConfig(
  uid: string,
  deviceId: string,
  cfg: ThermostatConfig
): Promise<void> {
  const path = `devices/${deviceId}`;
  const clamp = (v: number, min: number, max: number) =>
    Math.round(Math.max(min, Math.min(max, Number(v) || 0)) * 10) / 10;

  const clean: ThermostatConfig = {
    enabled: Boolean(cfg.enabled),
    mode: cfg.mode,
    fanPinKey: cfg.fanPinKey,
    heaterPinKey: cfg.heaterPinKey,
    coolOnC: clamp(cfg.coolOnC, -10, 70),
    coolOffC: clamp(cfg.coolOffC, -10, 70),
    heatOnC: clamp(cfg.heatOnC, -10, 70),
    heatOffC: clamp(cfg.heatOffC, -10, 70),
    minSwitchSec: Math.round(Math.max(0, Math.min(300, Number(cfg.minSwitchSec) || 0))),
    maxTempAlarmC: clamp(cfg.maxTempAlarmC, 0, 80),
    minTempAlarmC: clamp(cfg.minTempAlarmC, -40, 60),
    failSafeOff: Boolean(cfg.failSafeOff),
    humHighFanOn: Boolean(cfg.humHighFanOn),
    humOnPct: Math.round(Math.max(10, Math.min(100, Number(cfg.humOnPct) || 75))),
    humOffPct: Math.round(Math.max(0, Math.min(100, Number(cfg.humOffPct) || 65))),
  };

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'devices', deviceId), {
      thermostat: clean,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'devices', deviceId, 'logs', makeDocId('log')), {
      ownerId: uid,
      deviceId,
      pinKey: clean.mode === 'HEAT' ? clean.heaterPinKey : clean.fanPinKey,
      pinName: 'ควบคุมอุณหภูมิอัตโนมัติ',
      action: 'CONFIG',
      source: 'web',
      previousValue: '-',
      newValue: clean.enabled ? clean.mode : 'OFF',
      note: `บันทึก Thermostat: ${clean.enabled ? clean.mode : 'ปิด'} · พัดลม ${clean.fanPinKey}(≥${clean.coolOnC}°C) · ฮีตเตอร์ ${clean.heaterPinKey}(≤${clean.heatOnC}°C)`.slice(0, 160),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function simulateDeviceHeartbeat(
  deviceId: string,
  currentAdc: number
): Promise<void> {
  const path = `devices/${deviceId}`;
  const nextAdc = Math.max(40, Math.min(980, Math.round(currentAdc + (Math.random() * 80 - 40))));
  const nextRssi = -48 - Math.floor(Math.random() * 24);
  try {
    await updateDoc(doc(db, 'devices', deviceId), {
      ipAddress: '192.168.1.108',
      wifiRssi: nextRssi,
      firmwareVersion: '1.2.0',
      isOnline: true,
      adcValue: nextAdc,
      lastSeenAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDeviceCascade(uid: string, deviceId: string): Promise<void> {
  const path = `devices/${deviceId}`;
  try {
    const subcollections = ['pins', 'schedules', 'scenes', 'logs'];
    for (const sub of subcollections) {
      while (true) {
        const snap = await getDocs(
          query(
            collection(db, 'devices', deviceId, sub),
            where('ownerId', '==', uid),
            limit(200)
          )
        );
        if (snap.empty) break;
        const batch = writeBatch(db);
        snap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
        if (snap.size < 200) break;
      }
    }
    await deleteDoc(doc(db, 'devices', deviceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Pins ----------
export function subscribePins(
  uid: string,
  deviceId: string,
  onData: (pins: PinChannel[]) => void
): Unsubscribe {
  const path = `devices/${deviceId}/pins`;
  const q = query(
    collection(db, 'devices', deviceId, 'pins'),
    where('ownerId', '==', uid),
    limit(20)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: PinChannel[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<PinChannel, 'id'>),
      }));
      list.sort((a, b) => a.sortOrder - b.sortOrder);
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function togglePinState(
  uid: string,
  pin: PinChannel,
  nextState: boolean,
  source: LogSource = 'web',
  note = ''
): Promise<void> {
  if (pin.locked || pin.mode === 'DISABLED' || pin.mode === 'INPUT_ADC') return;
  const path = `devices/${pin.deviceId}/pins/${pin.id}`;
  try {
    const batch = writeBatch(db);
    const pinRef = doc(db, 'devices', pin.deviceId, 'pins', pin.id);
    const nextBrightness =
      nextState && pin.mode === 'PWM' && pin.brightness === 0
        ? 75
        : pin.brightness;

    batch.update(pinRef, {
      state: nextState,
      brightness: nextBrightness,
      updatedAt: serverTimestamp(),
    });

    const logRef = doc(db, 'devices', pin.deviceId, 'logs', makeDocId('log'));
    batch.set(logRef, {
      ownerId: uid,
      deviceId: pin.deviceId,
      pinKey: pin.pinKey,
      pinName: pin.name.slice(0, 80),
      action: (nextState ? 'ON' : 'OFF') as LogAction,
      source,
      previousValue: pin.state ? 'ON' : 'OFF',
      newValue: nextState ? 'ON' : 'OFF',
      note: (note || (nextState ? `เปิดไฟ ${pin.name}` : `ปิดไฟ ${pin.name}`)).slice(0, 160),
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setPinBrightness(
  uid: string,
  pin: PinChannel,
  brightness: number
): Promise<void> {
  if (pin.locked || pin.mode !== 'PWM') return;
  const clamped = Math.max(0, Math.min(100, Math.round(brightness)));
  const nextState = clamped > 0;
  const path = `devices/${pin.deviceId}/pins/${pin.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'devices', pin.deviceId, 'pins', pin.id), {
      brightness: clamped,
      state: nextState,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'devices', pin.deviceId, 'logs', makeDocId('log')), {
      ownerId: uid,
      deviceId: pin.deviceId,
      pinKey: pin.pinKey,
      pinName: pin.name.slice(0, 80),
      action: 'PWM',
      source: 'web',
      previousValue: `${pin.brightness}%`,
      newValue: `${clamped}%`,
      note: `ปรับความสว่าง ${pin.name} เป็น ${clamped}%`.slice(0, 160),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function togglePinLock(
  uid: string,
  pin: PinChannel,
  locked: boolean
): Promise<void> {
  const path = `devices/${pin.deviceId}/pins/${pin.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'devices', pin.deviceId, 'pins', pin.id), {
      locked,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'devices', pin.deviceId, 'logs', makeDocId('log')), {
      ownerId: uid,
      deviceId: pin.deviceId,
      pinKey: pin.pinKey,
      pinName: pin.name.slice(0, 80),
      action: locked ? 'LOCK' : 'UNLOCK',
      source: 'web',
      previousValue: pin.locked ? 'LOCKED' : 'UNLOCKED',
      newValue: locked ? 'LOCKED' : 'UNLOCKED',
      note: locked ? `ล็อกป้องกันการกดพลาด ${pin.pinKey}` : `ปลดล็อก ${pin.pinKey}`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updatePinConfig(
  uid: string,
  pin: PinChannel,
  config: {
    name: string;
    room: string;
    mode: PinMode;
    activeLogic: ActiveLogic;
    bootState: BootState;
    wattage: number;
    iconType: IconType;
  }
): Promise<void> {
  const path = `devices/${pin.deviceId}/pins/${pin.id}`;
  const isDisabling = config.mode === 'DISABLED';
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'devices', pin.deviceId, 'pins', pin.id), {
      name: config.name.trim().slice(0, 60) || pin.name,
      room: config.room.trim().slice(0, 40) || pin.room,
      mode: config.mode,
      activeLogic: config.activeLogic,
      bootState: config.bootState,
      wattage: Math.max(0, Math.min(5000, Number(config.wattage) || 0)),
      iconType: config.iconType,
      state: isDisabling ? false : pin.state,
      brightness: isDisabling ? 0 : pin.brightness,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'devices', pin.deviceId, 'logs', makeDocId('log')), {
      ownerId: uid,
      deviceId: pin.deviceId,
      pinKey: pin.pinKey,
      pinName: config.name.trim().slice(0, 80) || pin.name,
      action: 'CONFIG',
      source: 'web',
      previousValue: pin.mode,
      newValue: config.mode,
      note: `บันทึกการตั้งค่าขา ${pin.pinKey} (${config.activeLogic})`.slice(0, 160),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setMasterPinsState(
  uid: string,
  deviceId: string,
  pins: PinChannel[],
  targetState: boolean,
  filterRoom?: string
): Promise<void> {
  const candidates = pins.filter(
    (p) =>
      p.pinKey !== 'A0' &&
      p.mode !== 'DISABLED' &&
      !p.locked &&
      (!filterRoom || p.room === filterRoom)
  );
  if (candidates.length === 0) return;

  const path = `devices/${deviceId}/pins`;
  try {
    const batch = writeBatch(db);
    for (const p of candidates) {
      batch.update(doc(db, 'devices', deviceId, 'pins', p.id), {
        state: targetState,
        brightness: targetState && p.mode === 'PWM' && p.brightness === 0 ? 75 : p.brightness,
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'devices', deviceId, 'logs', makeDocId('log')), {
      ownerId: uid,
      deviceId,
      pinKey: filterRoom ? 'ZONE' : 'ALL',
      pinName: filterRoom ? `โซน${filterRoom}` : 'ทุกขาที่เปิดใช้งาน',
      action: targetState ? 'MASTER_ON' : 'MASTER_OFF',
      source: 'web',
      previousValue: '-',
      newValue: targetState ? 'ON' : 'OFF',
      note: `${targetState ? 'เปิด' : 'ปิด'}ไฟพร้อมกัน ${candidates.length} ช่อง${filterRoom ? ` (${filterRoom})` : ''}`.slice(0, 160),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------- Scenes ----------
export function subscribeScenes(
  uid: string,
  deviceId: string,
  onData: (scenes: LightingScene[]) => void
): Unsubscribe {
  const path = `devices/${deviceId}/scenes`;
  const q = query(
    collection(db, 'devices', deviceId, 'scenes'),
    where('ownerId', '==', uid),
    limit(20)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<LightingScene, 'id'>),
      }));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function applyScene(
  uid: string,
  deviceId: string,
  pins: PinChannel[],
  scene: LightingScene
): Promise<void> {
  const path = `devices/${deviceId}/scenes/${scene.id}`;
  try {
    const batch = writeBatch(db);
    let updatedCount = 0;
    for (const p of pins) {
      if (p.pinKey === 'A0' || p.mode === 'DISABLED' || p.locked) continue;
      const key = p.pinKey as ControllablePinKey;
      if (typeof scene.targetStates[key] === 'boolean') {
        const nextVal = scene.targetStates[key] as boolean;
        batch.update(doc(db, 'devices', deviceId, 'pins', p.id), {
          state: nextVal,
          brightness: nextVal && p.mode === 'PWM' && p.brightness === 0 ? 75 : p.brightness,
          updatedAt: serverTimestamp(),
        });
        updatedCount += 1;
      }
    }
    batch.set(doc(db, 'devices', deviceId, 'logs', makeDocId('log')), {
      ownerId: uid,
      deviceId,
      pinKey: 'SCENE',
      pinName: scene.name.slice(0, 80),
      action: 'SCENE',
      source: 'scene',
      previousValue: '-',
      newValue: `${updatedCount} ช่อง`,
      note: `เรียกใช้ฉากแสง "${scene.name}"`.slice(0, 160),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCurrentAsScene(
  uid: string,
  deviceId: string,
  name: string,
  description: string,
  pins: PinChannel[]
): Promise<void> {
  const sceneId = makeDocId('scene');
  const path = `devices/${deviceId}/scenes/${sceneId}`;
  const targetStates: Partial<Record<ControllablePinKey, boolean>> = {};
  for (const p of pins) {
    if (p.pinKey !== 'A0' && p.mode !== 'DISABLED') {
      targetStates[p.pinKey as ControllablePinKey] = p.state;
    }
  }
  try {
    await setDoc(doc(db, 'devices', deviceId, 'scenes', sceneId), {
      ownerId: uid,
      deviceId,
      name: name.trim().slice(0, 60) || 'ฉากใหม่',
      description: description.trim().slice(0, 160),
      presetType: 'custom',
      targetStates,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteScene(deviceId: string, sceneId: string): Promise<void> {
  const path = `devices/${deviceId}/scenes/${sceneId}`;
  try {
    await deleteDoc(doc(db, 'devices', deviceId, 'scenes', sceneId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Schedules ----------
export function subscribeSchedules(
  uid: string,
  deviceId: string,
  onData: (schedules: ScheduleRule[]) => void
): Unsubscribe {
  const path = `devices/${deviceId}/schedules`;
  const q = query(
    collection(db, 'devices', deviceId, 'schedules'),
    where('ownerId', '==', uid),
    limit(40)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ScheduleRule, 'id'>),
      }));
      list.sort((a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createSchedule(
  uid: string,
  deviceId: string,
  input: {
    title: string;
    pinKey: SchedulePinKey;
    action: 'ON' | 'OFF' | 'PWM';
    brightness: number;
    hour: number;
    minute: number;
    days: number[];
  }
): Promise<void> {
  const id = makeDocId('sched');
  const path = `devices/${deviceId}/schedules/${id}`;
  try {
    await setDoc(doc(db, 'devices', deviceId, 'schedules', id), {
      ownerId: uid,
      deviceId,
      title: input.title.trim().slice(0, 80) || 'ตารางเปิด-ปิดไฟ',
      pinKey: input.pinKey,
      action: input.action,
      brightness: Math.max(0, Math.min(100, Math.round(input.brightness))),
      hour: Math.max(0, Math.min(23, Math.round(input.hour))),
      minute: Math.max(0, Math.min(59, Math.round(input.minute))),
      days: input.days.length > 0 ? input.days.slice(0, 7) : [0, 1, 2, 3, 4, 5, 6],
      enabled: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleScheduleEnabled(
  deviceId: string,
  scheduleId: string,
  enabled: boolean
): Promise<void> {
  const path = `devices/${deviceId}/schedules/${scheduleId}`;
  try {
    await updateDoc(doc(db, 'devices', deviceId, 'schedules', scheduleId), {
      enabled,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSchedule(
  deviceId: string,
  scheduleId: string
): Promise<void> {
  const path = `devices/${deviceId}/schedules/${scheduleId}`;
  try {
    await deleteDoc(doc(db, 'devices', deviceId, 'schedules', scheduleId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Activity Logs ----------
export function subscribeLogs(
  uid: string,
  deviceId: string,
  onData: (logs: ActivityLog[]) => void
): Unsubscribe {
  const path = `devices/${deviceId}/logs`;
  const q = query(
    collection(db, 'devices', deviceId, 'logs'),
    where('ownerId', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ActivityLog, 'id'>),
      }));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function clearDeviceLogs(
  uid: string,
  deviceId: string
): Promise<void> {
  const path = `devices/${deviceId}/logs`;
  try {
    const snap = await getDocs(
      query(
        collection(db, 'devices', deviceId, 'logs'),
        where('ownerId', '==', uid),
        limit(100)
      )
    );
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    if (!snap.empty) {
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

