import React, { useState, useEffect } from 'react';
import { Clock, Plus, Trash2, Timer } from 'lucide-react';
import { PinChannel, SchedulePinKey, ScheduleRule } from '../types';
import { DAY_LABELS_SHORT } from '../lib/esp8266Pins';

interface Props {
  pins: PinChannel[];
  schedules: ScheduleRule[];
  onCreateSchedule: (input: {
    title: string;
    pinKey: SchedulePinKey;
    action: 'ON' | 'OFF' | 'PWM';
    brightness: number;
    hour: number;
    minute: number;
    days: number[];
  }) => Promise<void>;
  onToggleSchedule: (scheduleId: string, enabled: boolean) => Promise<void>;
  onDeleteSchedule: (scheduleId: string) => Promise<void>;
  onTriggerAutoOff: (pin: PinChannel) => Promise<void>;
}

interface ActiveCountdown {
  pinKey: string;
  pinName: string;
  endsAt: number;
}

export function SchedulesView({
  pins,
  schedules,
  onCreateSchedule,
  onToggleSchedule,
  onDeleteSchedule,
  onTriggerAutoOff,
}: Props) {
  const usablePins = pins.filter((p) => p.pinKey !== 'A0' && p.mode !== 'DISABLED');

  const [title, setTitle] = useState('');
  const [pinKey, setPinKey] = useState<SchedulePinKey>('D7');
  const [action, setAction] = useState<'ON' | 'OFF' | 'PWM'>('ON');
  const [brightness, setBrightness] = useState(80);
  const [timeStr, setTimeStr] = useState('18:30');
  const [days, setDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [saving, setSaving] = useState(false);

  // Quick countdown timer (session-based auto-off)
  const [timerPinKey, setTimerPinKey] = useState<string>(usablePins[0]?.pinKey || 'D1');
  const [timerMinutes, setTimerMinutes] = useState<number>(30);
  const [countdowns, setCountdowns] = useState<ActiveCountdown[]>([]);
  const [nowTs, setNowTs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (countdowns.length === 0) return;
    const interval = window.setInterval(() => {
      const current = Date.now();
      setNowTs(current);
      setCountdowns((prev) => {
        const remaining: ActiveCountdown[] = [];
        for (const item of prev) {
          if (current >= item.endsAt) {
            const targetPin = pins.find((p) => p.pinKey === item.pinKey);
            if (targetPin) {
              void onTriggerAutoOff(targetPin);
            }
          } else {
            remaining.push(item);
          }
        }
        return remaining;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [countdowns.length, pins, onTriggerAutoOff]);

  const toggleDay = (day: number) => {
    setDays((prev) => {
      if (prev.includes(day)) {
        if (prev.length === 1) return prev;
        return prev.filter((d) => d !== day);
      }
      return [...prev, day].sort((a, b) => a - b);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const [hStr, mStr] = timeStr.split(':');
    const hour = Math.max(0, Math.min(23, Number(hStr) || 0));
    const minute = Math.max(0, Math.min(59, Number(mStr) || 0));
    setSaving(true);
    try {
      await onCreateSchedule({
        title: title.trim() || `${action === 'OFF' ? 'ปิด' : 'เปิด'}ไฟขา ${pinKey}`,
        pinKey,
        action,
        brightness: action === 'PWM' ? brightness : action === 'ON' ? 100 : 0,
        hour,
        minute,
        days,
      });
      setTitle('');
    } finally {
      setSaving(false);
    }
  };

  const startCountdown = () => {
    const targetPin = usablePins.find((p) => p.pinKey === timerPinKey);
    if (!targetPin) return;
    const endsAt = Date.now() + timerMinutes * 60 * 1000;
    setCountdowns((prev) => [
      ...prev.filter((c) => c.pinKey !== targetPin.pinKey),
      { pinKey: targetPin.pinKey, pinName: targetPin.name, endsAt },
    ]);
    setNowTs(Date.now());
  };

  const formatRemaining = (endsAt: number) => {
    const totalSec = Math.max(0, Math.floor((endsAt - nowTs) / 1000));
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">
          ตั้งเวลาเปิด-ปิดอัตโนมัติ
        </h2>
        <p className="text-sm text-slate-500 mt-0.5">
          ตารางเวลาจะถูกบันทึกลง Firebase และฝังลงในโค้ดเฟิร์มแวร์ ESP8266 เพื่อทำงานออฟไลน์ผ่าน NTP (UTC+7)
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form: Add Recurring Schedule */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Clock className="w-4 h-4 text-slate-600" />
            เพิ่มตารางเวลาใหม่
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">ชื่อตาราง</span>
            <input
              type="text"
              required
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น เปิดไฟหน้าบ้านตอนเย็น"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">เลือกขา</span>
              <select
                value={pinKey}
                onChange={(e) => setPinKey(e.target.value as SchedulePinKey)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              >
                <option value="ALL">ทุกขาที่เปิดใช้งาน</option>
                {usablePins.map((p) => (
                  <option key={p.pinKey} value={p.pinKey}>
                    {p.pinKey} · {p.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">เวลา</span>
              <input
                type="time"
                required
                value={timeStr}
                onChange={(e) => setTimeStr(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">คำสั่ง</span>
              <select
                value={action}
                onChange={(e) => setAction(e.target.value as 'ON' | 'OFF' | 'PWM')}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              >
                <option value="ON">เปิดไฟ (ON)</option>
                <option value="OFF">ปิดไฟ (OFF)</option>
                <option value="PWM">หรี่ความสว่าง (PWM)</option>
              </select>
            </label>

            {action === 'PWM' && (
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-700">
                  ความสว่าง (%)
                </span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={brightness}
                  onChange={(e) => setBrightness(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                />
              </label>
            )}
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-slate-700">ทำซ้ำในวัน</span>
            <div className="flex flex-wrap gap-1.5">
              {DAY_LABELS_SHORT.map((label, idx) => {
                const active = days.includes(idx);
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => toggleDay(idx)}
                    className={`w-9 h-9 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {saving ? 'กำลังบันทึก...' : 'เพิ่มตารางเวลา'}
          </button>
        </form>

        {/* Right: Active Schedules & Auto-Off Countdown */}
        <div className="lg:col-span-7 space-y-5">
          {/* Countdown Auto-off */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Timer className="w-4 h-4 text-amber-600" />
              นับถอยหลังปิดไฟอัตโนมัติ (ใช้งานขณะเปิดหน้าเว็บ)
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex-1 min-w-[160px] space-y-1">
                <span className="text-xs text-slate-500">เลือกช่องไฟ</span>
                <select
                  value={timerPinKey}
                  onChange={(e) => setTimerPinKey(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {usablePins.map((p) => (
                    <option key={p.pinKey} value={p.pinKey}>
                      {p.pinKey} · {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="w-32 space-y-1">
                <span className="text-xs text-slate-500">ระยะเวลา</span>
                <select
                  value={timerMinutes}
                  onChange={(e) => setTimerMinutes(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value={1}>1 นาที (ทดสอบ)</option>
                  <option value={15}>15 นาที</option>
                  <option value={30}>30 นาที</option>
                  <option value={60}>60 นาที</option>
                  <option value={120}>2 ชั่วโมง</option>
                </select>
              </label>
              <button
                type="button"
                onClick={startCountdown}
                className="px-4 py-2 text-sm font-medium text-amber-900 bg-amber-100 hover:bg-amber-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                เริ่มนับถอยหลัง
              </button>
            </div>

            {countdowns.length > 0 && (
              <div className="divide-y divide-slate-100 border-t border-slate-100 pt-2">
                {countdowns.map((c) => (
                  <div
                    key={c.pinKey}
                    className="py-2 flex items-center justify-between gap-3 text-xs"
                  >
                    <span className="text-slate-700">
                      จะปิด <span className="font-semibold">{c.pinName}</span> ({c.pinKey})
                    </span>
                    <div className="flex items-center gap-3">
                      <span className="font-mono tabular-nums font-semibold text-amber-700">
                        {formatRemaining(c.endsAt)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setCountdowns((prev) => prev.filter((x) => x.pinKey !== c.pinKey))
                        }
                        className="text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        ยกเลิก
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Saved Schedule List */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                ตารางเวลาที่บันทึกไว้ ({schedules.length})
              </h3>
            </div>
            {schedules.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                ยังไม่มีตารางเวลา กดเพิ่มตารางเวลาทางด้านซ้ายได้เลย
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {schedules.map((sc) => (
                  <div
                    key={sc.id}
                    className="px-5 py-4 flex items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-baseline gap-3">
                        <span className="font-mono tabular-nums text-xl font-bold text-slate-900">
                          {String(sc.hour).padStart(2, '0')}:
                          {String(sc.minute).padStart(2, '0')}
                        </span>
                        <span className="text-sm font-medium text-slate-900 truncate">
                          {sc.title}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        ขา {sc.pinKey} ·{' '}
                        {sc.action === 'ON'
                          ? 'เปิดไฟ'
                          : sc.action === 'OFF'
                          ? 'ปิดไฟ'
                          : `หรี่ไฟ ${sc.brightness}%`}{' '}
                        · {sc.days.length === 7
                          ? 'ทุกวัน'
                          : sc.days.map((d) => DAY_LABELS_SHORT[d]).join(', ')}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={sc.enabled}
                        onClick={() => onToggleSchedule(sc.id, !sc.enabled)}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                          sc.enabled ? 'bg-slate-900' : 'bg-slate-300'
                        }`}
                        aria-label={`เปิด/ปิดตาราง ${sc.title}`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                            sc.enabled ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSchedule(sc.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-md cursor-pointer"
                        aria-label={`ลบตาราง ${sc.title}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
