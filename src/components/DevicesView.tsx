import { useState } from 'react';
import { Plus, Pencil, Trash2, Copy, Check, Wifi } from 'lucide-react';
import { Device } from '../types';
import { BOARD_LABELS, getWifiQualityLabel } from '../lib/esp8266Pins';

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
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleCopy = async (id: string) => {
    await navigator.clipboard.writeText(id);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            จัดการอุปกรณ์ ESP8266 ทั้งหมด
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            เพิ่มได้หลายบอร์ด เช่น ชั้น 1 ชั้น 2 หรือโรงจอดรถ โดยแยกขาและประวัติอิสระจากกัน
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {devices.map((dev) => {
          const isActive = dev.id === activeDeviceId;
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
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 shrink-0">
                  <Wifi className="w-3.5 h-3.5" />
                  {dev.isOnline ? 'ออนไลน์' : 'ออฟไลน์'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3 border-t border-b border-slate-100 py-3 text-xs">
                <div>
                  <p className="text-slate-500">IP ภายใน</p>
                  <p className="font-mono tabular-nums text-slate-900 mt-0.5">
                    {dev.ipAddress}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">สัญญาณ Wi-Fi</p>
                  <p className="font-mono tabular-nums text-slate-900 mt-0.5">
                    {dev.wifiRssi} dBm
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {getWifiQualityLabel(dev.wifiRssi)}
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
                  className="inline-flex items-center gap-1.5 font-mono text-slate-600 hover:text-slate-900 cursor-pointer truncate max-w-[60%]"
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
                  {!isActive && (
                    <button
                      type="button"
                      onClick={() => onSelectDevice(dev.id)}
                      className="px-3 py-1.5 font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                    >
                      เลือกใช้งาน
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onEditDevice(dev)}
                    className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100 cursor-pointer"
                    aria-label="แก้ไขบอร์ด"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  {deletingId === dev.id ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await onDeleteDevice(dev.id);
                        setDeletingId(null);
                      }}
                      className="px-2.5 py-1.5 font-medium text-white bg-red-600 hover:bg-red-700 rounded-md cursor-pointer"
                    >
                      ยืนยันลบ
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setDeletingId(dev.id)}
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
