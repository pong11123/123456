import React, { useState, useEffect } from 'react';
import { X, Check } from 'lucide-react';
import { BoardType, Device } from '../types';
import { BOARD_LABELS } from '../lib/esp8266Pins';

interface Props {
  open: boolean;
  editingDevice?: Device | null;
  onClose: () => void;
  onSubmit: (input: {
    name: string;
    location: string;
    boardType: BoardType;
    notes: string;
  }) => Promise<void>;
}

export function DeviceModal({ open, editingDevice, onClose, onSubmit }: Props) {
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [boardType, setBoardType] = useState<BoardType>('nodemcu_v3');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingDevice) {
      setName(editingDevice.name);
      setLocation(editingDevice.location);
      setBoardType(editingDevice.boardType);
      setNotes(editingDevice.notes || '');
    } else {
      setName('ESP8266 บอร์ดควบคุมบ้าน');
      setLocation('ชั้น 1 ตู้ควบคุมไฟ');
      setBoardType('nodemcu_v3');
      setNotes('ต่อรีเลย์ 8 ช่อง + หรี่ไฟ LED เส้น');
    }
  }, [open, editingDevice]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSubmit({ name, location, boardType, notes });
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
        className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            {editingDevice ? 'แก้ไขข้อมูลอุปกรณ์ ESP8266' : 'เพิ่มบอร์ด ESP8266 ใหม่'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">ชื่อบอร์ด</span>
            <input
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              placeholder="เช่น กล่องไฟชั้นล่าง"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">ตำแหน่งติดตั้ง</span>
            <input
              type="text"
              maxLength={80}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              placeholder="เช่น ห้องนั่งเล่น / หน้าบ้าน"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">รุ่นฮาร์ดแวร์</span>
            <select
              value={boardType}
              onChange={(e) => setBoardType(e.target.value as BoardType)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
            >
              {(Object.keys(BOARD_LABELS) as BoardType[]).map((key) => (
                <option key={key} value={key}>
                  {BOARD_LABELS[key]}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">หมายเหตุ</span>
            <textarea
              rows={2}
              maxLength={300}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900 resize-none"
              placeholder="รายละเอียดการต่อวงจรรีเลย์หรือจุดจ่ายไฟ"
            />
          </label>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              {saving ? 'กำลังบันทึก...' : editingDevice ? 'บันทึกการแก้ไข' : 'สร้างบอร์ดและขาทั้งหมด'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
