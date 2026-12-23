import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Download, Trash2, Search } from 'lucide-react';
import { ActivityLog } from '../types';

interface Props {
  logs: ActivityLog[];
  onClearLogs: () => Promise<void>;
}

const ACTION_LABELS: Record<string, string> = {
  ON: 'เปิดไฟ',
  OFF: 'ปิดไฟ',
  PWM: 'ปรับความสว่าง',
  CONFIG: 'ตั้งค่าขา',
  SCENE: 'เรียกฉากแสง',
  SCHEDULE: 'ตามตารางเวลา',
  LOCK: 'ล็อกสวิตช์',
  UNLOCK: 'ปลดล็อก',
  MASTER_ON: 'เปิดทั้งหมด',
  MASTER_OFF: 'ปิดทั้งหมด',
};

const SOURCE_LABELS: Record<string, string> = {
  web: 'หน้าเว็บ',
  schedule: 'ตั้งเวลา',
  scene: 'ฉากแสง',
  device: 'บอร์ด ESP8266',
};

function formatDate(log: ActivityLog): string {
  const ts = log.createdAt;
  if (!ts || typeof ts.toDate !== 'function') return 'กำลังบันทึก...';
  const d = ts.toDate();
  return d.toLocaleString('th-TH', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function HistoryView({ logs, onClearLogs }: Props) {
  const [searchText, setSearchText] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [confirmClear, setConfirmClear] = useState(false);

  const filteredLogs = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return logs.filter((l) => {
      if (actionFilter !== 'ALL' && l.action !== actionFilter) return false;
      if (!q) return true;
      return (
        l.pinKey.toLowerCase().includes(q) ||
        l.pinName.toLowerCase().includes(q) ||
        l.note.toLowerCase().includes(q)
      );
    });
  }, [logs, searchText, actionFilter]);

  const chartData = useMemo(() => {
    const counts = new Map<string, number>();
    logs.forEach((l) => {
      if (l.pinKey === 'ALL' || l.pinKey === 'ZONE' || l.pinKey === 'SCENE') return;
      counts.set(l.pinKey, (counts.get(l.pinKey) || 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([pin, count]) => ({ pin, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  }, [logs]);

  const exportCsv = () => {
    const header = ['เวลา', 'ขา', 'ชื่อช่อง', 'คำสั่ง', 'แหล่งที่มา', 'ค่าเดิม', 'ค่าใหม่', 'รายละเอียด'];
    const rows = filteredLogs.map((l) => [
      formatDate(l),
      l.pinKey,
      l.pinName,
      ACTION_LABELS[l.action] || l.action,
      SOURCE_LABELS[l.source] || l.source,
      l.previousValue,
      l.newValue,
      l.note,
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `esp8266-history-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            ประวัติการเปิด-ปิดย้อนหลัง
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            บันทึกกิจกรรมทั้งหมดแบบแก้ไขย้อนหลังไม่ได้ (Immutable Audit Trail · สูงสุด 60 รายการล่าสุด)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            disabled={filteredLogs.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            ส่งออก CSV
          </button>
          {confirmClear ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={async () => {
                  await onClearLogs();
                  setConfirmClear(false);
                }}
                className="px-3 py-2 text-xs font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 cursor-pointer"
              >
                ยืนยันล้างประวัติ
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-3 py-2 text-xs font-medium text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer"
              >
                ยกเลิก
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              disabled={logs.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-40 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              ล้างประวัติ
            </button>
          )}
        </div>
      </div>

      {/* Chart */}
      {chartData.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">
            ความถี่การสั่งงานแยกตามขา GPIO
          </h3>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 4, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="pin"
                  tick={{ fill: '#475569', fontSize: 12, fontFamily: 'JetBrains Mono' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#F1F5F9' }}
                  contentStyle={{
                    borderRadius: 8,
                    border: '1px solid #E2E8F0',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" name="จำนวนครั้ง" fill="#0F172A" radius={[6, 6, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="ค้นหาชื่อขา ห้อง หรือรายละเอียด..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15"
          />
        </div>
        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15"
        >
          <option value="ALL">ทุกคำสั่ง</option>
          <option value="ON">เปิดไฟ (ON)</option>
          <option value="OFF">ปิดไฟ (OFF)</option>
          <option value="PWM">ปรับความสว่าง (PWM)</option>
          <option value="SCENE">เรียกฉากแสง</option>
          <option value="CONFIG">ตั้งค่าขา</option>
          <option value="MASTER_ON">เปิดทั้งหมด</option>
          <option value="MASTER_OFF">ปิดทั้งหมด</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-3 px-4">เวลา</th>
                <th className="py-3 px-4">ขา</th>
                <th className="py-3 px-4">คำสั่ง</th>
                <th className="py-3 px-4">เปลี่ยนแปลง</th>
                <th className="py-3 px-4">แหล่งที่มา</th>
                <th className="py-3 px-4">รายละเอียด</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                    ยังไม่มีรายการประวัติที่ตรงกับเงื่อนไข
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                      {formatDate(log)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-mono text-xs font-semibold text-slate-900">
                        {log.pinKey}
                      </span>
                      <span className="text-xs text-slate-500 ml-1.5">
                        {log.pinName}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs font-medium text-slate-800">
                      {ACTION_LABELS[log.action] || log.action}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap font-mono tabular-nums text-xs text-slate-600">
                      {log.previousValue} →{' '}
                      <span className={log.newValue === 'ON' ? 'text-amber-700 font-semibold' : 'text-slate-900 font-semibold'}>
                        {log.newValue}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-500">
                      {SOURCE_LABELS[log.source] || log.source}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-xs truncate">
                      {log.note}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
