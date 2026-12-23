import { useEffect, useState, useMemo } from 'react';
import {
  Power,
  Lock,
  Unlock,
  Settings2,
  Sun,
  Moon,
  LogOut,
  Plus,
  Trash2,
  RefreshCw,
  Thermometer,
  Droplets,
} from 'lucide-react';
import { Device, LightingScene, PinChannel } from '../types';
import {
  ROOM_OPTIONS,
  SAFETY_LABELS,
  formatLastSeenLabel,
  getWifiQualityLabel,
  isDeviceActuallyOnline,
} from '../lib/esp8266Pins';
import { PinIcon } from './PinIcon';
import { Esp8266BoardSvg } from './Esp8266BoardSvg';

interface Props {
  device: Device;
  pins: PinChannel[];
  scenes: LightingScene[];
  electricityRate: number;
  selectedPinKey: string | null;
  onSelectPinKey: (key: string) => void;
  onTogglePin: (pin: PinChannel, nextState: boolean) => Promise<void>;
  onChangeBrightness: (pin: PinChannel, brightness: number) => Promise<void>;
  onToggleLock: (pin: PinChannel, locked: boolean) => Promise<void>;
  onConfigurePin: (pin: PinChannel) => void;
  onMasterPower: (targetState: boolean, room?: string) => Promise<void>;
  onApplyScene: (scene: LightingScene) => Promise<void>;
  onSaveScene: (name: string, description: string) => Promise<void>;
  onDeleteScene: (sceneId: string) => Promise<void>;
  onSyncHeartbeat: () => Promise<void>;
  onOpenDhtSetup?: () => void;
  onOpenThermostat?: () => void;
}

function SceneIcon({ type }: { type: LightingScene['presetType'] }) {
  if (type === 'sleep' || type === 'night') return <Moon className="w-4 h-4" />;
  if (type === 'away') return <LogOut className="w-4 h-4" />;
  return <Sun className="w-4 h-4" />;
}

export function OverviewView({
  device,
  pins,
  scenes,
  electricityRate,
  selectedPinKey,
  onSelectPinKey,
  onTogglePin,
  onChangeBrightness,
  onToggleLock,
  onConfigurePin,
  onMasterPower,
  onApplyScene,
  onSaveScene,
  onDeleteScene,
  onSyncHeartbeat,
  onOpenDhtSetup,
  onOpenThermostat,
}: Props) {
  const [roomFilter, setRoomFilter] = useState<string>('ทั้งหมด');
  const [showDisabled, setShowDisabled] = useState<boolean>(false);
  const [syncing, setSyncing] = useState(false);
  const [addingScene, setAddingScene] = useState(false);
  const [sceneName, setSceneName] = useState('');
  const [sceneDesc, setSceneDesc] = useState('');
  const [draftBrightness, setDraftBrightness] = useState<Record<string, number>>({});
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 10_000);
    return () => window.clearInterval(timer);
  }, []);

  const deviceOnline = isDeviceActuallyOnline(device, nowMs);
  const deviceConnectedOnce = Boolean(device.ipAddress && device.ipAddress !== '-');
  const lastSeenText = formatLastSeenLabel(device.lastSeenAt, device.ipAddress, nowMs);

  const controllablePins = useMemo(
    () => pins.filter((p) => p.pinKey !== 'A0'),
    [pins]
  );

  const activeOutputPins = useMemo(
    () => controllablePins.filter((p) => p.mode !== 'DISABLED'),
    [controllablePins]
  );

  const turnedOnPins = useMemo(
    () => activeOutputPins.filter((p) => p.state),
    [activeOutputPins]
  );

  const liveWatts = useMemo(
    () =>
      turnedOnPins.reduce((sum, p) => {
        const factor = p.mode === 'PWM' ? p.brightness / 100 : 1;
        return sum + p.wattage * factor;
      }, 0),
    [turnedOnPins]
  );

  const estimatedDailyCost = ((liveWatts / 1000) * 6 * electricityRate).toFixed(2);
  const adcPercent = Math.round((device.adcValue / 1024) * 100);

  const filteredPins = useMemo(() => {
    return controllablePins.filter((p) => {
      if (!showDisabled && p.mode === 'DISABLED') return false;
      if (roomFilter !== 'ทั้งหมด' && p.room !== roomFilter) return false;
      return true;
    });
  }, [controllablePins, roomFilter, showDisabled]);

  const handleSync = async () => {
    setSyncing(true);
    try {
      await onSyncHeartbeat();
    } finally {
      setSyncing(false);
    }
  };

  const handleCreateScene = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sceneName.trim()) return;
    await onSaveScene(sceneName.trim(), sceneDesc.trim() || 'บันทึกจากสถานะปัจจุบัน');
    setSceneName('');
    setSceneDesc('');
    setAddingScene(false);
  };

  return (
    <div className="space-y-6">
      {/* KPI summary strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 border border-slate-200 rounded-xl overflow-hidden">
        <div className="bg-white p-5">
          <p className="text-xs text-slate-500">สถานะไฟที่เปิดอยู่</p>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1.5">
            {turnedOnPins.length}
            <span className="text-sm font-normal text-slate-400">
              {' '}
              / {activeOutputPins.length} ขา
            </span>
          </p>
          <p className="text-xs text-slate-500 mt-1">
            เปิดใช้จากทั้งหมด 11 ขาเอาต์พุต
          </p>
        </div>

        <div className="bg-white p-5">
          <p className="text-xs text-slate-500">กำลังไฟขณะนี้ (ประมาณ)</p>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1.5">
            {liveWatts.toFixed(0)}
            <span className="text-sm font-normal text-slate-400"> W</span>
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            เปิดวันละ 6 ชม. ≈ {estimatedDailyCost} บาท/วัน
          </p>
        </div>

        <div className="bg-white p-5">
          <p className="text-xs text-slate-500">สัญญาณ Wi-Fi บอร์ด</p>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1.5">
            {deviceOnline && deviceConnectedOnce ? device.wifiRssi : '—'}
            {deviceOnline && deviceConnectedOnce && (
              <span className="text-sm font-normal text-slate-400"> dBm</span>
            )}
          </p>
          <p className={`text-xs mt-1 ${deviceOnline ? 'text-emerald-700' : 'text-slate-500'}`}>
            {deviceOnline
              ? `ออนไลน์ · ${getWifiQualityLabel(device.wifiRssi)} · ${device.ipAddress}`
              : `ออฟไลน์ · ${lastSeenText}`}
          </p>
        </div>

        <div className="bg-white p-5 flex flex-col justify-between">
          <div>
            <p className="text-xs text-slate-500">เซนเซอร์แสง A0 (ADC0)</p>
            <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1.5">
              {device.adcValue}
              <span className="text-sm font-normal text-slate-400">
                {' '}
                / 1024
              </span>
            </p>
          </div>
          <div className="flex items-center justify-between gap-2 mt-1">
            <span className="text-xs text-slate-500 tabular-nums">
              ความสว่างรอบตัว {adcPercent}%
            </span>
            <button
              type="button"
              onClick={handleSync}
              disabled={syncing}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900 cursor-pointer disabled:opacity-50"
              title="จำลอง/อัปเดตสัญญาณบอร์ด"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              อัปเดต
            </button>
          </div>
        </div>
      </section>

      {/* DHT22 Environment Sensor Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-slate-200 border border-slate-200 rounded-xl overflow-hidden">
        <div className="bg-white px-5 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="p-2.5 rounded-lg bg-amber-50 text-amber-600 shrink-0">
              <Thermometer className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-xs text-slate-500">อุณหภูมิห้อง (DHT22)</p>
              <p className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                {typeof device.temperatureC === 'number'
                  ? device.temperatureC.toFixed(1)
                  : '—'}
                <span className="text-sm font-normal text-slate-400"> °C</span>
              </p>
            </div>
          </div>
          <span className="text-xs text-slate-500 whitespace-nowrap shrink-0">
            {device.dhtPinKey && device.dhtPinKey !== 'NONE'
              ? `ขา ${device.dhtPinKey}`
              : 'ยังไม่ตั้งขา'}
          </span>
        </div>

        <div className="bg-white px-5 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="p-2.5 rounded-lg bg-sky-50 text-sky-600 shrink-0">
              <Droplets className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-xs text-slate-500">ความชื้นสัมพัทธ์ (DHT22)</p>
              <p className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                {typeof device.humidityPct === 'number'
                  ? device.humidityPct.toFixed(1)
                  : '—'}
                <span className="text-sm font-normal text-slate-400"> %</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {device.dhtPinKey && device.dhtPinKey !== 'NONE' && device.thermostat && (
              <span
                className={`text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md ${
                  device.thermostat.enabled && device.thermostat.mode !== 'OFF'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                {device.thermostat.enabled && device.thermostat.mode !== 'OFF'
                  ? device.thermostat.mode
                  : 'ปิดอัตโนมัติ'}
              </span>
            )}
            {device.dhtPinKey && device.dhtPinKey !== 'NONE' && onOpenThermostat ? (
              <button
                type="button"
                onClick={onOpenThermostat}
                className="text-xs font-medium text-amber-700 hover:text-amber-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                ควบคุมอุณหภูมิ
              </button>
            ) : (
              onOpenDhtSetup && (
                <button
                  type="button"
                  onClick={onOpenDhtSetup}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {device.dhtPinKey && device.dhtPinKey !== 'NONE'
                    ? 'ตั้งค่าขา / โค้ด'
                    : 'เปิดใช้งาน DHT22'}
                </button>
              )
            )}
          </div>
        </div>
      </section>

      {/* Main 2-column workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Controls, Scenes & Pin Cards */}
        <div className="xl:col-span-8 space-y-6">
          {/* Quick Scenes */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-slate-900">
                ฉากแสงลัด &amp; สวิตช์หลัก
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onMasterPower(
                      true,
                      roomFilter === 'ทั้งหมด' ? undefined : roomFilter
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-900 bg-amber-100 hover:bg-amber-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Power className="w-3.5 h-3.5" />
                  เปิดทั้งหมด
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onMasterPower(
                      false,
                      roomFilter === 'ทั้งหมด' ? undefined : roomFilter
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Power className="w-3.5 h-3.5" />
                  ปิดทั้งหมด
                </button>
                <button
                  type="button"
                  onClick={() => setAddingScene((v) => !v)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  บันทึกฉาก
                </button>
              </div>
            </div>

            {addingScene && (
              <form
                onSubmit={handleCreateScene}
                className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-end"
              >
                <label className="flex-1 space-y-1">
                  <span className="text-xs font-medium text-slate-700">ชื่อฉาก</span>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={sceneName}
                    onChange={(e) => setSceneName(e.target.value)}
                    placeholder="เช่น ดูหนังกลางคืน"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                  />
                </label>
                <label className="flex-1 space-y-1">
                  <span className="text-xs font-medium text-slate-700">คำอธิบายสั้น</span>
                  <input
                    type="text"
                    maxLength={120}
                    value={sceneDesc}
                    onChange={(e) => setSceneDesc(e.target.value)}
                    placeholder="จำสถานะทุกขาในขณะนี้"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                  />
                </label>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  บันทึก
                </button>
              </form>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {scenes.map((scene) => (
                <div
                  key={scene.id}
                  className="group bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-3.5 flex items-start justify-between gap-2 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onApplyScene(scene)}
                    className="flex items-start gap-2.5 text-left flex-1 min-w-0 cursor-pointer"
                  >
                    <span className="p-2 rounded-lg bg-slate-100 text-slate-700 group-hover:bg-amber-100 group-hover:text-amber-800 transition-colors shrink-0">
                      <SceneIcon type={scene.presetType} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {scene.name}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                        {scene.description || 'คลิกเพื่อเรียกใช้'}
                      </p>
                    </div>
                  </button>
                  {scene.presetType === 'custom' && (
                    <button
                      type="button"
                      onClick={() => onDeleteScene(scene.id)}
                      className="p-1.5 text-slate-300 hover:text-red-600 rounded-md cursor-pointer"
                      aria-label={`ลบฉาก ${scene.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Room Filter Bar + Pin Cards */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {['ทั้งหมด', ...ROOM_OPTIONS].map((room) => (
                  <button
                    key={room}
                    type="button"
                    onClick={() => setRoomFilter(room)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      roomFilter === room
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {room}
                  </button>
                ))}
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showDisabled}
                  onChange={(e) => setShowDisabled(e.target.checked)}
                  className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                />
                แสดงขาที่ปิดใช้งาน (RX / TX)
              </label>
            </div>

            {filteredPins.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
                <p className="text-sm font-medium text-slate-900">
                  ไม่พบขาควบคุมในโซนที่เลือก
                </p>
                <p className="text-xs text-slate-500">
                  ลองเปลี่ยนโซน หรือเปิดดูขาที่ปิดใช้งานด้านบน
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredPins.map((pin) => {
                  const isDisabled = pin.mode === 'DISABLED';
                  const isOn = pin.state && !isDisabled;
                  const isSelected = selectedPinKey === pin.pinKey;
                  const sliderValue = draftBrightness[pin.id] ?? pin.brightness;

                  return (
                    <div
                      key={pin.id}
                      onClick={() => onSelectPinKey(pin.pinKey)}
                      className={`rounded-xl border p-4 transition-colors ${
                        isOn
                          ? 'bg-amber-50/45 border-amber-300'
                          : isDisabled
                          ? 'bg-slate-50 border-slate-200 opacity-75'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      } ${isSelected ? 'ring-2 ring-slate-900/15' : ''}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <div
                            className={`p-2.5 rounded-lg shrink-0 transition-colors ${
                              isOn
                                ? 'bg-amber-500 text-white'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            <PinIcon type={pin.iconType} className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 truncate">
                              {pin.name}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                              {pin.pinKey} · GPIO{pin.gpio} ·{' '}
                              <span className="font-sans">{pin.room}</span>
                            </p>
                          </div>
                        </div>

                        {/* Tactile Toggle Switch */}
                        <button
                          type="button"
                          role="switch"
                          aria-checked={isOn}
                          disabled={isDisabled || pin.locked}
                          onClick={(e) => {
                            e.stopPropagation();
                            onTogglePin(pin, !pin.state);
                          }}
                          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                            isOn ? 'bg-amber-500' : 'bg-slate-300'
                          }`}
                          aria-label={`สลับไฟ ${pin.name}`}
                        >
                          <span
                            className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                              isOn ? 'translate-x-6' : 'translate-x-1'
                            }`}
                          />
                        </button>
                      </div>

                      {/* PWM Brightness slider */}
                      {pin.mode === 'PWM' && !isDisabled && (
                        <div
                          className="mt-4 pt-3 border-t border-slate-200/70 space-y-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-500">ความสว่าง (PWM)</span>
                            <span className="font-mono tabular-nums font-medium text-slate-800">
                              {isOn ? sliderValue : 0}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={isOn ? sliderValue : 0}
                            disabled={pin.locked}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              setDraftBrightness((prev) => ({
                                ...prev,
                                [pin.id]: val,
                              }));
                            }}
                            onMouseUp={(e) => {
                              const val = Number((e.target as HTMLInputElement).value);
                              onChangeBrightness(pin, val);
                            }}
                            onTouchEnd={(e) => {
                              const val = Number((e.target as HTMLInputElement).value);
                              onChangeBrightness(pin, val);
                            }}
                            onKeyUp={(e) => {
                              const val = Number((e.target as HTMLInputElement).value);
                              onChangeBrightness(pin, val);
                            }}
                            className="w-full accent-amber-500 cursor-pointer disabled:cursor-not-allowed"
                          />
                        </div>
                      )}

                      {/* Unboxed quiet metadata + action icons */}
                      <div className="mt-3 pt-2.5 border-t border-slate-200/60 flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span className="truncate">
                          {isDisabled
                            ? 'ปิดใช้งาน'
                            : isOn
                            ? 'กำลังเปิด'
                            : 'ปิดอยู่'}{' '}
                          · {pin.activeLogic === 'ACTIVE_LOW' ? 'Active LOW' : 'Active HIGH'} ·{' '}
                          <span className="font-mono tabular-nums">{pin.wattage}W</span>
                          {pin.safetyTier !== 'SAFE' && (
                            <> · {SAFETY_LABELS[pin.safetyTier]}</>
                          )}
                        </span>

                        <div
                          className="flex items-center gap-1 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => onToggleLock(pin, !pin.locked)}
                            className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                              pin.locked
                                ? 'text-amber-700 bg-amber-100'
                                : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
                            }`}
                            title={pin.locked ? 'ปลดล็อกสวิตช์' : 'ล็อกป้องกันการกดพลาด'}
                          >
                            {pin.locked ? (
                              <Lock className="w-3.5 h-3.5" />
                            ) : (
                              <Unlock className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onConfigurePin(pin)}
                            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                            title={`ตั้งค่าขา ${pin.pinKey}`}
                          >
                            <Settings2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right: Interactive ESP8266 Hardware Pinout Board */}
        <aside className="xl:col-span-4 xl:sticky xl:top-6">
          <Esp8266BoardSvg
            pins={pins}
            selectedPinKey={selectedPinKey}
            adcValue={device.adcValue}
            onSelectPin={(pin) => {
              onSelectPinKey(pin.pinKey);
              onConfigurePin(pin);
            }}
          />
        </aside>
      </div>
    </div>
  );
}
