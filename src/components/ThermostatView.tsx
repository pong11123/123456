import { useEffect, useMemo, useState } from 'react';
import {
  Thermometer,
  Droplets,
  Fan,
  Flame,
  ShieldCheck,
  AlertTriangle,
  Power,
  Code2,
  Save,
  RotateCcw,
} from 'lucide-react';
import {
  ActivityLog,
  ControllablePinKey,
  DEFAULT_THERMOSTAT_CONFIG,
  Device,
  PinChannel,
  ThermostatConfig,
  ThermostatMode,
} from '../types';

interface Props {
  device: Device;
  pins: PinChannel[];
  logs: ActivityLog[];
  onSaveConfig: (cfg: ThermostatConfig) => Promise<void>;
  onOpenFirmware: () => void;
}

const PIN_CHOICES: ControllablePinKey[] = [
  'D8',
  'D7',
  'D6',
  'D5',
  'D4',
  'D3',
  'D2',
  'D1',
  'D0',
  'RX',
  'TX',
];

const MODE_OPTIONS: Array<{
  id: ThermostatMode;
  label: string;
  desc: string;
}> = [
  { id: 'OFF', label: 'ปิดระบบ', desc: 'คุมพัดลม/ฮีตเตอร์แบบแมนนวล' },
  { id: 'COOL', label: 'โหมดเย็น', desc: 'เปิดพัดลมเมื่ออากาศร้อน' },
  { id: 'HEAT', label: 'โหมดร้อน', desc: 'เปิดฮีตเตอร์เมื่ออากาศเย็น' },
  { id: 'AUTO', label: 'อัตโนมัติ', desc: 'คุมทั้งพัดลมและฮีตเตอร์' },
];

const QUICK_PRESETS: Array<{
  name: string;
  subtitle: string;
  patch: Partial<ThermostatConfig>;
}> = [
  {
    name: 'ทั่วไปในบ้าน',
    subtitle: '22–30°C',
    patch: {
      mode: 'AUTO',
      coolOnC: 30,
      coolOffC: 28,
      heatOnC: 22,
      heatOffC: 24,
      maxTempAlarmC: 40,
      minTempAlarmC: 15,
      humHighFanOn: false,
    },
  },
  {
    name: 'โรงเรือน / ต้นไม้',
    subtitle: '20–28°C · ชื้น 75%',
    patch: {
      mode: 'AUTO',
      coolOnC: 28,
      coolOffC: 26,
      heatOnC: 20,
      heatOffC: 22,
      maxTempAlarmC: 36,
      minTempAlarmC: 14,
      humHighFanOn: true,
      humOnPct: 75,
      humOffPct: 65,
    },
  },
  {
    name: 'ระบายความร้อนตู้ไฟ',
    subtitle: 'พัดลม ≥ 32°C',
    patch: {
      mode: 'COOL',
      coolOnC: 32,
      coolOffC: 29,
      maxTempAlarmC: 45,
      minTempAlarmC: 10,
      humHighFanOn: false,
    },
  },
  {
    name: 'กกสัตว์ / คุมร้อน',
    subtitle: 'ฮีตเตอร์ 32–34°C',
    patch: {
      mode: 'HEAT',
      heatOnC: 32,
      heatOffC: 34,
      coolOnC: 37,
      coolOffC: 35,
      maxTempAlarmC: 39,
      minTempAlarmC: 28,
      humHighFanOn: false,
    },
  },
];

export function ThermostatView({
  device,
  pins,
  logs,
  onSaveConfig,
  onOpenFirmware,
}: Props) {
  const savedConfig = useMemo<ThermostatConfig>(
    () => ({ ...DEFAULT_THERMOSTAT_CONFIG, ...(device.thermostat || {}) }),
    [device.thermostat]
  );

  const [draft, setDraft] = useState<ThermostatConfig>(savedConfig);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  useEffect(() => {
    setDraft(savedConfig);
  }, [device.id, savedConfig]);

  const fanPin = pins.find((p) => p.pinKey === draft.fanPinKey);
  const heaterPin = pins.find((p) => p.pinKey === draft.heaterPinKey);
  const dhtReady = device.dhtPinKey && device.dhtPinKey !== 'NONE';
  const hasTemp = typeof device.temperatureC === 'number';
  const hasHum = typeof device.humidityPct === 'number';
  const currentTemp = hasTemp ? (device.temperatureC as number) : null;
  const currentHum = hasHum ? (device.humidityPct as number) : null;

  const isDirty = JSON.stringify(draft) !== JSON.stringify(savedConfig);

  const validationErrors = useMemo(() => {
    const errs: string[] = [];
    if (draft.mode === 'AUTO' && draft.fanPinKey === draft.heaterPinKey) {
      errs.push('โหมดอัตโนมัติต้องเลือกขาพัดลมกับขาฮีตเตอร์คนละขากัน');
    }
    if (draft.coolOffC >= draft.coolOnC) {
      errs.push('อุณหภูมิปิดพัดลม ต้องต่ำกว่าอุณหภูมิเปิดพัดลม');
    }
    if (draft.heatOnC >= draft.heatOffC) {
      errs.push('อุณหภูมิเปิดฮีตเตอร์ ต้องต่ำกว่าอุณหภูมิปิดฮีตเตอร์');
    }
    if (draft.mode === 'AUTO' && draft.heatOffC >= draft.coolOffC) {
      errs.push('โหมดอัตโนมัติ: อุณหภูมิปิดฮีตเตอร์ควรต่ำกว่าอุณหภูมิปิดพัดลม เพื่อกันตัด-ต่อชนกัน');
    }
    if (draft.humHighFanOn && draft.humOffPct >= draft.humOnPct) {
      errs.push('ความชื้นปิดพัดลม ต้องต่ำกว่าความชื้นเปิดพัดลม');
    }
    if (draft.minTempAlarmC >= draft.maxTempAlarmC) {
      errs.push('เกณฑ์เตือนเย็นเกิน ต้องต่ำกว่าเกณฑ์เตือนร้อนเกิน');
    }
    if (dhtReady && (draft.fanPinKey === device.dhtPinKey || draft.heaterPinKey === device.dhtPinKey)) {
      errs.push(`ห้ามเลือกขา ${device.dhtPinKey} เพราะใช้งานกับเซนเซอร์ DHT22 อยู่`);
    }
    return errs;
  }, [draft, dhtReady, device.dhtPinKey]);

  const highAlarm = currentTemp !== null && currentTemp >= draft.maxTempAlarmC;
  const lowAlarm = currentTemp !== null && currentTemp <= draft.minTempAlarmC;

  const liveStatusText = useMemo(() => {
    if (!draft.enabled || draft.mode === 'OFF') return 'ปิดระบบควบคุมอัตโนมัติ';
    if (!hasTemp) return 'รอสัญญาณอุณหภูมิจาก DHT22';
    if ((draft.mode === 'COOL' || draft.mode === 'AUTO') && fanPin?.state) {
      return `กำลังทำความเย็น (พัดลม ${draft.fanPinKey} ทำงาน)`;
    }
    if ((draft.mode === 'HEAT' || draft.mode === 'AUTO') && heaterPin?.state) {
      return `กำลังทำความร้อน (ฮีตเตอร์ ${draft.heaterPinKey} ทำงาน)`;
    }
    return 'อุณหภูมิอยู่ในช่วงเหมาะสม (สแตนด์บาย)';
  }, [draft.enabled, draft.mode, draft.fanPinKey, draft.heaterPinKey, hasTemp, fanPin?.state, heaterPin?.state]);

  const recentThermoLogs = useMemo(
    () =>
      logs
        .filter(
          (l) =>
            l.pinKey === draft.fanPinKey ||
            l.pinKey === draft.heaterPinKey ||
            l.note.includes('Thermostat') ||
            l.pinName.includes('DHT22') ||
            l.pinName.includes('อุณหภูมิ')
        )
        .slice(0, 8),
    [logs, draft.fanPinKey, draft.heaterPinKey]
  );

  // Gauge scale 10..50 °C
  const toPct = (c: number) => Math.max(0, Math.min(100, ((c - 10) / 40) * 100));

  const handleSave = async () => {
    if (validationErrors.length > 0) return;
    setSaving(true);
    setSaveNotice(null);
    try {
      await onSaveConfig(draft);
      setSaveNotice('บันทึกค่าเรียบร้อย — บอร์ด ESP8266 จะซิงค์อัตโนมัติภายใน 15 วินาที');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            ควบคุมอุณหภูมิอัตโนมัติ (Thermostat)
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            ทำงานอัตโนมัติบนบอร์ด ESP8266 ตลอด 24 ชม. แม้ปิดมือถือหรือเน็ตหลุด · ซิงค์ค่าจากหน้าเว็บได้ทันที
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenFirmware}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Code2 className="w-3.5 h-3.5" />
            โค้ด ESP8266 (.ino)
          </button>
          <button
            type="button"
            disabled={saving || validationErrors.length > 0}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'กำลังบันทึก...' : 'บันทึก & ซิงค์ลงบอร์ด'}
          </button>
        </div>
      </div>

      {/* Alarm Banners */}
      {(highAlarm || lowAlarm) && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            {highAlarm
              ? `แจ้งเตือนอุณหภูมิสูงเกินเกณฑ์! ขณะนี้ ${currentTemp?.toFixed(1)}°C (เกณฑ์เตือน ≥ ${draft.maxTempAlarmC}°C)`
              : `แจ้งเตือนอุณหภูมิต่ำเกินเกณฑ์! ขณะนี้ ${currentTemp?.toFixed(1)}°C (เกณฑ์เตือน ≤ ${draft.minTempAlarmC}°C)`}
          </span>
        </div>
      )}

      {!dhtReady && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
          <span className="inline-flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
            ยังไม่ได้ตั้งค่าขาเซนเซอร์ DHT22 (แนะนำขา D5) กรุณาจองขาก่อนดาวน์โหลดโค้ด .ino
          </span>
          <button
            type="button"
            onClick={onOpenFirmware}
            className="px-3 py-1.5 text-xs font-semibold text-slate-900 bg-amber-400 hover:bg-amber-300 rounded-lg cursor-pointer"
          >
            ไปตั้งค่า DHT22
          </button>
        </div>
      )}

      {saveNotice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-700">
          {saveNotice}
        </div>
      )}

      {/* Hero Live Summary + Mode + Outputs */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-slate-500">
                เซนเซอร์ DHT22 {dhtReady ? `· ขา ${device.dhtPinKey}` : ''}
              </p>
              <div className="flex items-baseline gap-4 mt-2">
                <p className="text-4xl font-bold text-slate-900 font-mono tabular-nums">
                  {currentTemp !== null ? currentTemp.toFixed(1) : '—'}
                  <span className="text-lg font-normal text-slate-400">°C</span>
                </p>
                <p className="text-xl font-semibold text-slate-700 font-mono tabular-nums inline-flex items-center gap-1">
                  <Droplets className="w-4 h-4 text-sky-600" />
                  {currentHum !== null ? currentHum.toFixed(1) : '—'}%
                </p>
              </div>
              <p className="text-xs text-slate-600 mt-2">{liveStatusText}</p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={draft.enabled}
              onClick={() => setDraft((prev) => ({ ...prev, enabled: !prev.enabled }))}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                draft.enabled ? 'bg-amber-500' : 'bg-slate-300'
              }`}
              aria-label="เปิด/ปิดระบบควบคุมอุณหภูมิอัตโนมัติ"
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  draft.enabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Power className="w-3.5 h-3.5" />
              {draft.enabled ? 'เปิดทำงานอัตโนมัติ' : 'ปิดอัตโนมัติ'}
            </span>
            {isDirty && (
              <span className="text-amber-700 font-medium">มีการแก้ไขที่ยังไม่บันทึก</span>
            )}
          </div>
        </div>

        {/* Live Fan / Heater Output Status Cards */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div
            className={`rounded-xl border p-5 flex flex-col justify-between gap-3 ${
              fanPin?.state
                ? 'bg-sky-50 border-sky-300'
                : 'bg-white border-slate-200'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span
                  className={`p-2.5 rounded-lg ${
                    fanPin?.state
                      ? 'bg-sky-500 text-white'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <Fan className={`w-5 h-5 ${fanPin?.state ? 'animate-spin' : ''}`} />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    พัดลมระบายอากาศ
                  </p>
                  <p className="text-xs font-mono text-slate-500">
                    ขา {draft.fanPinKey} · เปิด ≥ {draft.coolOnC}°C
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-slate-900">
                {fanPin?.state ? 'เปิดอยู่' : 'ปิดอยู่'}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              {fanPin?.mode === 'DISABLED'
                ? 'คำเตือน: ขานี้ปิดใช้งานอยู่ กรุณาเปิดในแท็บ ขา GPIO ทั้งหมด'
                : `ปิดอัตโนมัติเมื่อ ≤ ${draft.coolOffC}°C${draft.humHighFanOn ? ` · ความชื้น ≥ ${draft.humOnPct}%` : ''}`}
            </p>
          </div>

          <div
            className={`rounded-xl border p-5 flex flex-col justify-between gap-3 ${
              heaterPin?.state
                ? 'bg-amber-50/45 border-amber-300'
                : 'bg-white border-slate-200'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span
                  className={`p-2.5 rounded-lg ${
                    heaterPin?.state
                      ? 'bg-amber-500 text-white'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <Flame className="w-5 h-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    ฮีตเตอร์ทำความร้อน
                  </p>
                  <p className="text-xs font-mono text-slate-500">
                    ขา {draft.heaterPinKey} · เปิด ≤ {draft.heatOnC}°C
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-slate-900">
                {heaterPin?.state ? 'เปิดอยู่' : 'ปิดอยู่'}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              {heaterPin?.mode === 'DISABLED'
                ? 'คำเตือน: ขานี้ปิดใช้งานอยู่ กรุณาเปิดในแท็บ ขา GPIO ทั้งหมด'
                : `ปิดอัตโนมัติเมื่อ ≥ ${draft.heatOffC}°C · กันชนกับพัดลมอัตโนมัติ`}
            </p>
          </div>
        </div>
      </section>

      {/* Thermal Range Visualizer */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
            <Thermometer className="w-4 h-4 text-amber-600" />
            ช่วงการทำงาน (Hysteresis กันรีเลย์ตัด-ต่อรัว)
          </span>
          <span className="text-slate-500 font-mono tabular-nums">
            สเกล 10°C – 50°C
          </span>
        </div>

        <div className="relative h-6 rounded-full bg-slate-100 overflow-visible border border-slate-200">
          {/* Heat Zone */}
          {(draft.mode === 'HEAT' || draft.mode === 'AUTO') && (
            <div
              className="absolute top-0 bottom-0 left-0 rounded-l-full bg-amber-400/75"
              style={{ width: `${toPct(draft.heatOffC)}%` }}
            />
          )}
          {/* Cool Zone */}
          {(draft.mode === 'COOL' || draft.mode === 'AUTO') && (
            <div
              className="absolute top-0 bottom-0 right-0 rounded-r-full bg-sky-400/75"
              style={{ width: `${100 - toPct(draft.coolOffC)}%` }}
            />
          )}
          {/* Live Temp Marker */}
          {currentTemp !== null && (
            <div
              className="absolute -top-1.5 -bottom-1.5 w-1 bg-slate-900 rounded-full shadow"
              style={{ left: `${toPct(currentTemp)}%` }}
              title={`อุณหภูมิขณะนี้ ${currentTemp.toFixed(1)}°C`}
            />
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-500">
          <span>ฮีตเตอร์เปิด ≤ {draft.heatOnC}°C · ปิด ≥ {draft.heatOffC}°C</span>
          <span>
            {currentTemp !== null ? `ปัจจุบัน ${currentTemp.toFixed(1)}°C` : 'รอค่าจาก DHT22'}
          </span>
          <span>พัดลมปิด ≤ {draft.coolOffC}°C · เปิด ≥ {draft.coolOnC}°C</span>
        </div>
      </section>

      {/* Mode Selector + Quick Presets */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-5">
          {/* Mode Picker */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">เลือกโหมดการทำงาน</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {MODE_OPTIONS.map((opt) => {
                const active = draft.mode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        mode: opt.id,
                        enabled: opt.id === 'OFF' ? false : true,
                      }))
                    }
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <p className="text-xs font-semibold">{opt.label}</p>
                    <p
                      className={`text-[11px] mt-0.5 ${
                        active ? 'opacity-80' : 'text-slate-500'
                      }`}
                    >
                      {opt.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Detailed Settings Form */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                ตั้งค่าขาอุปกรณ์ &amp; เกณฑ์อุณหภูมิ
              </h3>
              <button
                type="button"
                onClick={() => setDraft(savedConfig)}
                disabled={!isDirty}
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 disabled:opacity-40 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                คืนค่าที่บันทึกล่าสุด
              </button>
            </div>

            {validationErrors.length > 0 && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 space-y-1 text-xs text-red-700">
                {validationErrors.map((err, i) => (
                  <p key={i}>• {err}</p>
                ))}
              </div>
            )}

            {/* Pin Selection */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1.5">
                <span className="text-xs font-medium text-slate-700">ขาพัดลมระบายอากาศ (Cool)</span>
                <select
                  value={draft.fanPinKey}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      fanPinKey: e.target.value as ControllablePinKey,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg"
                >
                  {PIN_CHOICES.map((k) => {
                    const p = pins.find((item) => item.pinKey === k);
                    return (
                      <option key={k} value={k}>
                        {k} (GPIO{p?.gpio ?? ''}) — {p?.name || k}
                        {k === 'D8' ? ' · แนะนำ' : ''}
                      </option>
                    );
                  })}
                </select>
              </label>

              <label className="space-y-1.5">
                <span className="text-xs font-medium text-slate-700">ขาฮีตเตอร์ทำความร้อน (Heat)</span>
                <select
                  value={draft.heaterPinKey}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      heaterPinKey: e.target.value as ControllablePinKey,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg"
                >
                  {PIN_CHOICES.map((k) => {
                    const p = pins.find((item) => item.pinKey === k);
                    return (
                      <option key={k} value={k}>
                        {k} (GPIO{p?.gpio ?? ''}) — {p?.name || k}
                        {k === 'D7' ? ' · แนะนำ' : ''}
                      </option>
                    );
                  })}
                </select>
              </label>
            </div>

            {/* Cooling & Heating Thresholds */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-700">เปิดพัดลมเมื่อ ≥ (°C)</span>
                <input
                  type="number"
                  step="0.5"
                  min={-10}
                  max={70}
                  value={draft.coolOnC}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, coolOnC: Number(e.target.value) }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-700">ปิดพัดลมเมื่อ ≤ (°C)</span>
                <input
                  type="number"
                  step="0.5"
                  min={-10}
                  max={70}
                  value={draft.coolOffC}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, coolOffC: Number(e.target.value) }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-700">เปิดฮีตเตอร์เมื่อ ≤ (°C)</span>
                <input
                  type="number"
                  step="0.5"
                  min={-10}
                  max={70}
                  value={draft.heatOnC}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, heatOnC: Number(e.target.value) }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-700">ปิดฮีตเตอร์เมื่อ ≥ (°C)</span>
                <input
                  type="number"
                  step="0.5"
                  min={-10}
                  max={70}
                  value={draft.heatOffC}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, heatOffC: Number(e.target.value) }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                />
              </label>
            </div>

            {/* Humidity-assisted Fan Ventilation */}
            <div className="pt-3 border-t border-slate-100 space-y-3">
              <label className="inline-flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={draft.humHighFanOn}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, humHighFanOn: e.target.checked }))
                  }
                  className="rounded border-slate-300"
                />
                เปิดพัดลมระบายความชื้นด้วย (เมื่อความชื้นเกินกำหนด)
              </label>
              {draft.humHighFanOn && (
                <div className="grid grid-cols-2 gap-3 max-w-sm">
                  <label className="space-y-1">
                    <span className="text-xs text-slate-600">เปิดพัดลมเมื่อ ≥ (%)</span>
                    <input
                      type="number"
                      min={10}
                      max={100}
                      value={draft.humOnPct}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, humOnPct: Number(e.target.value) }))
                      }
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs text-slate-600">ปิดพัดลมเมื่อ ≤ (%)</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={draft.humOffPct}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, humOffPct: Number(e.target.value) }))
                      }
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                    />
                  </label>
                </div>
              )}
            </div>

            {/* Safety & Alarm Settings */}
            <div className="pt-3 border-t border-slate-100 space-y-3">
              <p className="text-xs font-semibold text-slate-900 inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                ระบบความปลอดภัย &amp; การแจ้งเตือน
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="space-y-1">
                  <span className="text-xs text-slate-600">หน่วงกันรีเลย์รัว (วินาที)</span>
                  <input
                    type="number"
                    min={0}
                    max={300}
                    value={draft.minSwitchSec}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, minSwitchSec: Number(e.target.value) }))
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs text-slate-600">เตือนร้อนเกิน (°C)</span>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    max={80}
                    value={draft.maxTempAlarmC}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, maxTempAlarmC: Number(e.target.value) }))
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs text-slate-600">เตือนเย็นเกิน (°C)</span>
                  <input
                    type="number"
                    step="0.5"
                    min={-40}
                    max={60}
                    value={draft.minTempAlarmC}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, minTempAlarmC: Number(e.target.value) }))
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                  />
                </label>
              </div>
              <label className="inline-flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={draft.failSafeOff}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, failSafeOff: e.target.checked }))
                  }
                  className="rounded border-slate-300"
                />
                Fail-Safe: ปิดพัดลมและฮีตเตอร์อัตโนมัติหากเซนเซอร์ DHT22 ขาด/อ่านค่าไม่ได้เกิน 60 วินาที
              </label>
            </div>
          </div>
        </div>

        {/* Right Rail: Quick Presets + Recent Logs */}
        <aside className="xl:col-span-4 space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">โปรไฟล์ตั้งค่าด่วน</h3>
            <div className="space-y-2">
              {QUICK_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      ...preset.patch,
                      enabled: true,
                    }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer"
                >
                  <span className="text-xs font-semibold text-slate-900">
                    {preset.name}
                  </span>
                  <span className="text-[11px] font-mono text-slate-500">
                    {preset.subtitle}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              บันทึกการทำงานล่าสุด ({draft.fanPinKey} / {draft.heaterPinKey})
            </h3>
            {recentThermoLogs.length === 0 ? (
              <p className="text-xs text-slate-500">ยังไม่มีประวัติการเปลี่ยนสถานะ</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentThermoLogs.map((log) => (
                  <div key={log.id} className="py-2 text-xs space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-slate-900">
                        {log.pinKey} · {log.newValue}
                      </span>
                      <span className="text-[11px] text-slate-400 font-mono">
                        {log.createdAt?.toDate
                          ? log.createdAt.toDate().toLocaleTimeString('th-TH', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : ''}
                      </span>
                    </div>
                    <p className="text-slate-600 line-clamp-1">{log.note}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </section>
    </div>
  );
}
