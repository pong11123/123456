import React, { useState, useEffect } from 'react';
import { X, AlertTriangle, Check } from 'lucide-react';
import {
  ActiveLogic,
  BootState,
  IconType,
  PinChannel,
  PinMode,
} from '../types';
import { PIN_SPEC_MAP, ROOM_OPTIONS, SAFETY_LABELS } from '../lib/esp8266Pins';

interface Props {
  pin: PinChannel | null;
  onClose: () => void;
  onSave: (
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
  ) => Promise<void>;
}

const ICON_OPTIONS: Array<{ value: IconType; label: string }> = [
  { value: 'bulb', label: 'หลอดไฟ' },
  { value: 'ceiling', label: 'ไฟเพดาน' },
  { value: 'strip', label: 'ไฟเส้น LED' },
  { value: 'outdoor', label: 'ไฟภายนอก' },
  { value: 'fan', label: 'พัดลม' },
  { value: 'socket', label: 'ปลั๊กไฟ' },
  { value: 'pump', label: 'ปั๊มน้ำ' },
  { value: 'sensor', label: 'เซนเซอร์' },
];

export function PinConfigModal({ pin, onClose, onSave }: Props) {
  const [name, setName] = useState('');
  const [room, setRoom] = useState(ROOM_OPTIONS[0]);
  const [mode, setMode] = useState<PinMode>('OUTPUT');
  const [activeLogic, setActiveLogic] = useState<ActiveLogic>('ACTIVE_LOW');
  const [bootState, setBootState] = useState<BootState>('OFF');
  const [wattage, setWattage] = useState('18');
  const [iconType, setIconType] = useState<IconType>('bulb');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!pin) return;
    setName(pin.name);
    setRoom(pin.room);
    setMode(pin.mode);
    setActiveLogic(pin.activeLogic);
    setBootState(pin.bootState);
    setWattage(String(pin.wattage));
    setIconType(pin.iconType);
  }, [pin]);

  if (!pin) return null;

  const spec = PIN_SPEC_MAP[pin.pinKey];
  const isAnalog = pin.pinKey === 'A0';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(pin, {
        name,
        room,
        mode: isAnalog ? 'INPUT_ADC' : mode,
        activeLogic,
        bootState,
        wattage: Number(wattage) || 0,
        iconType,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xl max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              ตั้งค่าขา {pin.pinKey} · GPIO{pin.gpio}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {SAFETY_LABELS[pin.safetyTier]} ·{' '}
              {spec.supportsPwm ? 'รองรับหรี่ไฟ PWM' : 'ไม่รองรับ PWM'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
          {pin.safetyTier !== 'SAFE' && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">{spec.bootBehavior}</p>
                <p className="text-amber-800 mt-0.5">{spec.recommendation}</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5 sm:col-span-2">
              <span className="text-xs font-medium text-slate-700">
                ชื่อไฟ / อุปกรณ์ที่ต่อกับขานี้
              </span>
              <input
                type="text"
                required
                maxLength={60}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                placeholder="เช่น ไฟห้องนั่งเล่น"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">โซน / ห้อง</span>
              <select
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              >
                {ROOM_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">ไอคอน</span>
              <select
                value={iconType}
                onChange={(e) => setIconType(e.target.value as IconType)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              >
                {ICON_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            {!isAnalog && (
              <>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-700">
                    โหมดการทำงาน
                  </span>
                  <select
                    value={mode}
                    onChange={(e) => setMode(e.target.value as PinMode)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  >
                    <option value="OUTPUT">เปิด-ปิดดิจิทัล (Relay)</option>
                    {spec.supportsPwm && (
                      <option value="PWM">หรี่ความสว่าง (PWM 0–100%)</option>
                    )}
                    <option value="DISABLED">ปิดใช้งานขานี้</option>
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-700">
                    ตรรกะสัญญาณรีเลย์
                  </span>
                  <select
                    value={activeLogic}
                    onChange={(e) => setActiveLogic(e.target.value as ActiveLogic)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  >
                    <option value="ACTIVE_LOW">Active LOW (รีเลย์ทั่วไป)</option>
                    <option value="ACTIVE_HIGH">Active HIGH (MOSFET / LED)</option>
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-700">
                    สถานะเมื่อบอร์ดรีบูต
                  </span>
                  <select
                    value={bootState}
                    onChange={(e) => setBootState(e.target.value as BootState)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  >
                    <option value="OFF">ปิดไฟไว้ก่อน (ปลอดภัยสุด)</option>
                    <option value="ON">เปิดไฟทันที</option>
                    <option value="RESTORE">จำสถานะล่าสุดจาก Firebase</option>
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-700">
                    กำลังไฟโดยประมาณ (วัตต์)
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={5000}
                    value={wattage}
                    onChange={(e) => setWattage(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  />
                </label>
              </>
            )}
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" />
              {saving ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่า'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
