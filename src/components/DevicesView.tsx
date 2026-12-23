import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Copy, Check, Wifi, WifiOff, AlertTriangle } from 'lucide-react';
import { Device } from '../types';
import {
  BOARD_LABELS,
  formatLastSeenLabel,
  getWifiQualityLabel,
  isDeviceActuallyOnline,
} from '../lib/esp8266Pins';

interface Props {
  devices: Device[];
  activeDeviceId: string | null;
  onSelectDevice: (id: string) => void;
  onAddDevice: () => void;
  onEditDevice: (device: Device) => void;
  onDeleteDevice: (deviceId: string) => Promise<void>;
}

export function DevicesView({
  devices,
  activeDeviceId,
  onSelectDevice,
  onAddDevice,
  onEditDevice,
  onDeleteDevice,
}: Props) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 10_000);
    return () => window.clearInterval(timer);
  }, []);

  const handleCopy = async (id: string) => {
    await navigator.clipboard.writeText(id);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  const handleConfirmDelete = async (devId: string) => {
    setDeletingId(devId);
    setDeleteError(null);
    try {
      await onDeleteDevice(devId);
      setConfirmDeleteId(null);
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? `ลบอุปกรณ์ไม่สำเร็จ: ${err.message}`
          : 'ลบอุปกรณ์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            จัดการอุปกรณ์ ESP8266 ทั้งหมด
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            เพิ่มได้หลายบอร์ด เช่น ชั้น 1 ชั้น 2 หรือโรงจอดรถ โดยแยกขาและประวัติอิสระจากกัน (สถานะจะเปลี่ยนเป็นออฟไลน์อัตโนมัติหากบอร์ดไม่ส่งสัญญาณเกิน 90 วินาที)
          </p>
        </div>

        <button
          type="button"
          onClick={onAddDevice}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          เพิ่มบอร์ด ESP8266
        </button>
      </div>

      {deleteError && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span className="break-words">{deleteError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {devices.map((dev) => {
          const isActive = dev.id === activeDeviceId;
          const online = isDeviceActuallyOnline(dev, nowMs);
          const hasEverConnected = Boolean(dev.ipAddress && dev.ipAddress !== '-');
          const lastSeenLabel = formatLastSeenLabel(dev.lastSeenAt, dev.ipAddress, nowMs);
          const isConfirming = confirmDeleteId === dev.id;
          const isBusy = deletingId === dev.id;

          return (
            <div
              key={dev.id}
              className={`bg-white rounded-xl border p-5 space-y-4 transition-colors ${
                isActive ? 'border-slate-900 ring-1 ring-slate-900/10' : 'border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-slate-900 truncate">
                    {dev.name}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {BOARD_LABELS[dev.boardType]} · {dev.location || 'ไม่ได้ระบุตำแหน่ง'}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-medium ${
                      online ? 'text-emerald-700' : 'text-slate-500'
                    }`}
                  >
                    {online ? (
                      <Wifi className="w-3.5 h-3.5" />
                    ) : (
                      <WifiOff className="w-3.5 h-3.5" />
                    )}
                    {online ? 'ออนไลน์' : 'ออฟไลน์'}
                  </span>
                  <p className="text-[11px] text-slate-400 mt-0.5">{lastSeenLabel}</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 border-t border-b border-slate-100 py-3 text-xs">
                <div>
                  <p className="text-slate-500">IP ภายใน</p>
                  <p className="font-mono tabular-nums text-slate-900 mt-0.5 truncate">
                    {hasEverConnected ? dev.ipAddress : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">สัญญาณ Wi-Fi</p>
                  <p className="font-mono tabular-nums text-slate-900 mt-0.5">
                    {online && hasEverConnected ? `${dev.wifiRssi} dBm` : '—'}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {online && hasEverConnected
                      ? getWifiQualityLabel(dev.wifiRssi)
                      : 'ไม่มีสัญญาณ'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">เฟิร์มแวร์</p>
                  <p className="font-mono tabular-nums text-slate-900 mt-0.5">
                    v{dev.firmwareVersion}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => handleCopy(dev.id)}
                  className="inline-flex items-center gap-1.5 font-mono text-slate-600 hover:text-slate-900 cursor-pointer truncate max-w-[55%]"
                  title="คลิกเพื่อคัดลอก Device ID"
                >
                  {copiedId === dev.id ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="truncate">{dev.id}</span>
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  {!isActive && !isConfirming && (
                    <button
                      type="button"
                      onClick={() => onSelectDevice(dev.id)}
                      className="px-3 py-1.5 font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                    >
                      เลือกใช้งาน
                    </button>
                  )}
                  {!isConfirming && (
                    <button
                      type="button"
                      onClick={() => onEditDevice(dev)}
                      className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100 cursor-pointer"
                      aria-label="แก้ไขบอร์ด"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {isConfirming ? (
                    <>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setConfirmDeleteId(null);
                          setDeleteError(null);
                        }}
                        className="px-2.5 py-1.5 font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer disabled:opacity-50"
                      >
                        ยกเลิก
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleConfirmDelete(dev.id)}
                        className="px-2.5 py-1.5 font-medium text-white bg-red-600 hover:bg-red-700 rounded-md cursor-pointer disabled:opacity-60"
                      >
                        {isBusy ? 'กำลังลบ...' : 'ยืนยันลบ'}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDeleteId(dev.id);
                        setDeleteError(null);
                      }}
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50 cursor-pointer"
                      aria-label="ลบบอร์ด"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
