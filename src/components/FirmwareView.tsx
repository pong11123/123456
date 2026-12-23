import { useEffect, useMemo, useState } from 'react';
import {
  Copy,
  Check,
  Download,
  Code2,
  Github,
  KeyRound,
  Eye,
  EyeOff,
  ShieldAlert,
  Smartphone,
  ExternalLink,
  Thermometer,
} from 'lucide-react';
import { Device, PinChannel, ScheduleRule } from '../types';
import {
  generateEsp8266Firmware,
  generateStrongApPassword,
  GITHUB_WORKFLOW_YAML,
  GIT_COMMANDS_SNIPPET,
  APK_WORKFLOW_YAML,
} from '../lib/firmwareGenerator';
import { auth, firebaseMeta } from '../lib/firebase';
import { PWAInstallButton } from './PWAInstallButton';

const DHT_CANDIDATE_PINS: Array<NonNullable<Device['dhtPinKey']>> = [
  'D5',
  'D6',
  'D7',
  'D4',
  'D3',
  'D0',
  'D2',
  'D1',
  'D8',
];

interface Props {
  device: Device;
  pins: PinChannel[];
  schedules: ScheduleRule[];
  electricityRate: number;
  initialSubTab?: 'arduino' | 'github' | 'apk';
  onSubTabChange?: (tab: 'arduino' | 'github' | 'apk') => void;
  onUpdateRate: (rate: number) => Promise<void>;
  onUpdateDhtPin: (dhtPinKey: NonNullable<Device['dhtPinKey']>) => Promise<void>;
}

export function FirmwareView({
  device,
  pins,
  schedules,
  electricityRate,
  initialSubTab = 'arduino',
  onSubTabChange,
  onUpdateRate,
  onUpdateDhtPin,
}: Props) {
  const [internalSubTab, setInternalSubTab] = useState<'arduino' | 'github' | 'apk'>(initialSubTab);
  const subTab = onSubTabChange ? initialSubTab : internalSubTab;
  const setSubTab = (tab: 'arduino' | 'github' | 'apk') => {
    setInternalSubTab(tab);
    onSubTabChange?.(tab);
  };
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [rateDraft, setRateDraft] = useState(String(electricityRate));
  const [rateSaved, setRateSaved] = useState(false);

  const recommendedUnusedPin = useMemo<NonNullable<Device['dhtPinKey']>>(() => {
    const disabled = DHT_CANDIDATE_PINS.find((key) => {
      const p = pins.find((item) => item.pinKey === key);
      return p && p.mode === 'DISABLED';
    });
    return disabled || 'D5';
  }, [pins]);

  const [dhtPinDraft, setDhtPinDraft] = useState<NonNullable<Device['dhtPinKey']>>(
    device.dhtPinKey && device.dhtPinKey !== 'NONE'
      ? device.dhtPinKey
      : recommendedUnusedPin
  );
  useEffect(() => {
    setDhtPinDraft(
      device.dhtPinKey && device.dhtPinKey !== 'NONE'
        ? device.dhtPinKey
        : recommendedUnusedPin
    );
  }, [device.id, device.dhtPinKey, recommendedUnusedPin]);
  const [savingDht, setSavingDht] = useState(false);
  const [dhtMessage, setDhtMessage] = useState<string | null>(null);

  const [refreshToken, setRefreshToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [tokenMessage, setTokenMessage] = useState<string | null>(null);
  const [setupApPassword, setSetupApPassword] = useState<string>(() =>
    generateStrongApPassword(12)
  );
  const [showApPass, setShowApPass] = useState(false);

  const firmwareCode = useMemo(
    () =>
      generateEsp8266Firmware(device, pins, schedules, {
        refreshToken,
        dhtPinKey: dhtPinDraft,
        setupApPassword,
      }),
    [device, pins, schedules, refreshToken, dhtPinDraft, setupApPassword]
  );

  const previewCode = useMemo(() => {
    let out = firmwareCode;
    if (refreshToken && !showToken) {
      out = out.replace(
        `const char* FIREBASE_REFRESH_TOKEN = "${refreshToken.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}";`,
        'const char* FIREBASE_REFRESH_TOKEN = "••••••••••••••••••••••••"; // ซ่อนอยู่ (คัดลอก/ดาวน์โหลดจะใส่ค่าจริงให้อัตโนมัติ)'
      );
    }
    if (!showApPass) {
      out = out.replace(
        `const char* SETUP_AP_PASSWORD     = "${setupApPassword}";`,
        'const char* SETUP_AP_PASSWORD     = "••••••••••••"; // ซ่อนอยู่ (คัดลอก/ดาวน์โหลดจะใส่ค่าจริงให้อัตโนมัติ)'
      );
    }
    return out;
  }, [firmwareCode, refreshToken, showToken, setupApPassword, showApPass]);

  const handleLoadRefreshToken = () => {
    const token = auth.currentUser?.refreshToken || '';
    if (!token) {
      setTokenMessage('ไม่พบ Refresh Token ในเซสชันนี้ กรุณาออกจากระบบและเข้าสู่ระบบใหม่');
      return;
    }
    setRefreshToken(token);
    setTokenMessage('ดึง Refresh Token เรียบร้อยแล้ว กดคัดลอกหรือดาวน์โหลดไฟล์ .ino ด้านล่างได้เลย');
  };

  const copyText = async (text: string, id: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const downloadFile = (content: string, filename: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveRate = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateRate(Number(rateDraft) || 0);
    setRateSaved(true);
    window.setTimeout(() => setRateSaved(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            โค้ด ESP8266 &amp; การโฮสต์บน GitHub Pages
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            สร้างโค้ดอัตโนมัติตามค่าขาและตารางเวลาปัจจุบัน พร้อมขั้นตอนนำเว็บขึ้น GitHub Hosting
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setSubTab('arduino')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === 'arduino'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            โค้ด ESP8266 (.ino)
          </button>
          <button
            type="button"
            onClick={() => setSubTab('apk')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === 'apk'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            แอป Android (.apk)
          </button>
          <button
            type="button"
            onClick={() => setSubTab('github')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === 'github'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Github className="w-3.5 h-3.5" />
            โฮสต์ที่ GitHub
          </button>
        </div>
      </div>

      {/* Firebase Reference Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-slate-200 border border-slate-200 rounded-xl overflow-hidden text-xs">
        <div className="bg-white p-4">
          <p className="text-slate-500">Firebase Project ID</p>
          <p className="font-mono text-slate-900 font-medium mt-1 truncate">
            {firebaseMeta.projectId}
          </p>
        </div>
        <div className="bg-white p-4">
          <p className="text-slate-500">Firestore Database ID</p>
          <p className="font-mono text-slate-900 font-medium mt-1 truncate">
            {firebaseMeta.firestoreDatabaseId}
          </p>
        </div>
        <div className="bg-white p-4">
          <p className="text-slate-500">Device ID (บอร์ดที่เลือก)</p>
          <p className="font-mono text-slate-900 font-medium mt-1 truncate">
            {device.id}
          </p>
        </div>
      </div>

      {subTab === 'arduino' ? (
        <div className="space-y-4">
          {/* DHT22 Sensor Pin Assignment Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1 max-w-2xl">
                <h3 className="text-sm font-semibold text-slate-900 inline-flex items-center gap-2">
                  <Thermometer className="w-4 h-4 text-amber-600" />
                  เซนเซอร์อุณหภูมิ &amp; ความชื้น DHT22 (เลือกขาที่ไม่ได้ใช้)
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  แนะนำขา <strong className="font-mono">{recommendedUnusedPin}</strong> (บน NodeMCU v3 ขา <code className="font-mono text-slate-900">D5</code> อยู่ติดกับ <code className="font-mono text-slate-900">3V</code> และ <code className="font-mono text-slate-900">GND</code> เสียบสาย 3 เส้นคู่กันได้พอดี) ระบบจะเว้นขานี้ไม่ให้ชนกับรีเลย์ในโค้ด <code className="font-mono">.ino</code> ให้อัตโนมัติ
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={dhtPinDraft}
                  onChange={(e) => {
                    setDhtPinDraft(e.target.value as NonNullable<Device['dhtPinKey']>);
                    setDhtMessage(null);
                  }}
                  aria-label="เลือกขาต่อ DHT22"
                  className="px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                >
                  <option value="NONE">ไม่ใช้ DHT22</option>
                  {DHT_CANDIDATE_PINS.map((key) => {
                    const pin = pins.find((p) => p.pinKey === key);
                    const statusLabel =
                      pin?.mode === 'DISABLED' ? 'ว่าง/ปิดอยู่' : 'ใช้งานอยู่';
                    return (
                      <option key={key} value={key}>
                        {key} (GPIO{pin?.gpio ?? ''}) — {statusLabel}
                        {key === 'D5' ? ' · แนะนำ' : ''}
                      </option>
                    );
                  })}
                </select>
                <button
                  type="button"
                  disabled={savingDht}
                  onClick={async () => {
                    setSavingDht(true);
                    setDhtMessage(null);
                    try {
                      await onUpdateDhtPin(dhtPinDraft);
                      setDhtMessage(
                        dhtPinDraft === 'NONE'
                          ? 'ปิดการใช้งาน DHT22 แล้ว'
                          : `จองขา ${dhtPinDraft} ให้ DHT22 เรียบร้อยแล้ว กดคัดลอก/ดาวน์โหลด .ino ด้านล่างแล้วอัปโหลดได้เลย`
                      );
                    } finally {
                      setSavingDht(false);
                    }
                  }}
                  className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                >
                  {savingDht ? 'กำลังบันทึก...' : 'บันทึกขา & จองให้ DHT22'}
                </button>
              </div>
            </div>

            {dhtPinDraft !== 'NONE' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs bg-slate-50 border border-slate-200 rounded-lg p-3 text-slate-700">
                <div>
                  <span className="font-mono font-semibold text-slate-900">+</span> → <span className="font-mono">3V3</span>
                </div>
                <div>
                  <span className="font-mono font-semibold text-slate-900">-</span> → <span className="font-mono">GND</span>
                </div>
                <div>
                  <span className="font-mono font-semibold text-slate-900">out</span> → <span className="font-mono font-semibold text-amber-700">{dhtPinDraft}</span>
                </div>
                <p className="sm:col-span-3 text-[11px] text-slate-500 pt-1">
                  Arduino IDE: ติดตั้งไลบรารี <strong>DHT sensor library</strong> (Adafruit) และ <strong>Adafruit Unified Sensor</strong> เพิ่มเติมก่อนกด Upload
                </p>
              </div>
            )}

            {dhtMessage && (
              <p className="text-xs text-emerald-700 font-medium">{dhtMessage}</p>
            )}
          </div>

          {/* Refresh Token Setup Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-slate-900 inline-flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-amber-600" />
                  ยืนยันตัวตน ESP8266 (แก้ปัญหา HTTP 403 Permission Denied)
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed max-w-2xl">
                  กดปุ่มด้านขวาเพื่อดึง <strong>Refresh Token</strong> ของบัญชีนี้ไปฝังในไฟล์{' '}
                  <code className="font-mono text-slate-800">.ino</code> บอร์ด ESP8266 จะขอและต่ออายุ{' '}
                  <code className="font-mono text-slate-800">idToken</code> อัตโนมัติทุก 55 นาที
                  โดยไม่ต้องอัปโหลดโค้ดใหม่
                </p>
              </div>
              <button
                type="button"
                onClick={handleLoadRefreshToken}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                {refreshToken ? 'ดึง Token ใหม่' : 'ดึง Token สำหรับบอร์ดนี้'}
              </button>
            </div>

            {refreshToken && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  type={showToken ? 'text' : 'password'}
                  readOnly
                  value={refreshToken}
                  aria-label="Firebase Refresh Token"
                  className="flex-1 min-w-[200px] px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
                />
                <button
                  type="button"
                  onClick={() => setShowToken((v) => !v)}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  {showToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {showToken ? 'ซ่อน' : 'แสดง'}
                </button>
                <button
                  type="button"
                  onClick={() => copyText(refreshToken, 'token')}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  {copiedId === 'token' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedId === 'token' ? 'คัดลอกแล้ว' : 'คัดลอก Token'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRefreshToken('');
                    setTokenMessage(null);
                  }}
                  className="px-3 py-2 text-xs font-medium text-slate-500 hover:text-red-600 cursor-pointer"
                >
                  ล้างค่า
                </button>
              </div>
            )}

            {tokenMessage && (
              <p className="text-xs text-emerald-700 font-medium">{tokenMessage}</p>
            )}

            <div className="flex items-start gap-2 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
              <span>
                เก็บไฟล์ <code className="font-mono">.ino</code> ที่มี Refresh Token ไว้ในเครื่องของคุณเท่านั้น
                ห้ามแชร์หรืออัปโหลดขึ้น GitHub Repository แบบ Public
              </span>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="font-mono text-xs text-slate-300">
                  luminode_{device.id}.ino
                </span>
                {dhtPinDraft !== 'NONE' && (
                  <span className="font-mono text-[11px] text-amber-300">
                    · DHT22: {dhtPinDraft} (GPIO{pins.find((p) => p.pinKey === dhtPinDraft)?.gpio ?? ''})
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => copyText(firmwareCode, 'ino')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-md cursor-pointer"
                >
                  {copiedId === 'ino' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedId === 'ino' ? 'คัดลอกแล้ว' : 'คัดลอกโค้ด'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadFile(firmwareCode, `luminode_${device.id}.ino`)
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-900 bg-amber-400 hover:bg-amber-300 rounded-md cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  ดาวน์โหลด .ino
                </button>
              </div>
            </div>
            <pre className="p-4 text-[12px] leading-relaxed font-mono text-slate-200 overflow-x-auto max-h-[500px]">
              {previewCode}
            </pre>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-600 leading-relaxed">
            <div className="space-y-1.5">
              <p className="font-semibold text-slate-900">1. ตั้งค่า Wi-Fi ครั้งแรกผ่านมือถือ</p>
              <p>
                ไม่ต้องแก้ชื่อ Wi-Fi ในโค้ดก็ได้ หลังอัปโหลดบอร์ดจะปล่อยสัญญาณ{' '}
                <code className="font-mono text-slate-900">LumiNode-Setup-XXXX</code> เปิด{' '}
                <code className="font-mono text-slate-900">http://192.168.4.1</code> เพื่อเลือก Wi-Fi ได้เลย
              </p>
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] text-slate-500">รหัส AP สุ่มเฉพาะไฟล์นี้:</span>
                <code className="font-mono text-[11px] font-semibold text-slate-900 px-1.5 py-0.5 bg-slate-100 rounded">
                  {showApPass ? setupApPassword : '••••••••••••'}
                </code>
                <button
                  type="button"
                  onClick={() => setShowApPass((v) => !v)}
                  className="text-[11px] text-slate-600 hover:text-slate-900 underline cursor-pointer"
                >
                  {showApPass ? 'ซ่อน' : 'ดู'}
                </button>
                <button
                  type="button"
                  onClick={() => copyText(setupApPassword, 'ap-pass')}
                  className="text-[11px] text-slate-600 hover:text-slate-900 underline cursor-pointer"
                >
                  {copiedId === 'ap-pass' ? 'คัดลอกแล้ว' : 'คัดลอก'}
                </button>
                <button
                  type="button"
                  onClick={() => setSetupApPassword(generateStrongApPassword(12))}
                  className="text-[11px] text-amber-700 hover:text-amber-800 underline cursor-pointer"
                >
                  สุ่มใหม่
                </button>
              </div>
            </div>
            <div className="space-y-1">
              <p className="font-semibold text-slate-900">2. ย้ายบอร์ดไปบ้าน/ที่อื่น</p>
              <p>
                แค่เสียบปลั๊กที่ใหม่ หากไม่พบ Wi-Fi เดิมภายใน 18 วินาที บอร์ดจะเปิดโหมด{' '}
                <code className="font-mono text-slate-900">LumiNode-Setup-XXXX</code> ให้อัตโนมัติ
              </p>
            </div>
            <div className="space-y-1">
              <p className="font-semibold text-slate-900">3. เปลี่ยน Wi-Fi ที่เดิม</p>
              <p>
                กดปุ่ม <code className="font-mono text-slate-900">RST</code> บนบอร์ด{' '}
                <strong>3 ครั้งติดกัน</strong> (ห่างกันไม่เกิน 4 วินาที) บอร์ดจะเข้าหน้าตั้งค่า Wi-Fi ใหม่ทันที
              </p>
            </div>
          </div>

          <form
            onSubmit={handleSaveRate}
            className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-end justify-between gap-4"
          >
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                ตั้งค่าอัตราค่าไฟสำหรับการคำนวณบนหน้าหลัก
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                ใช้คำนวณค่าไฟประมาณการต่อวันตามกำลังวัตต์ที่ตั้งไว้ในแต่ละขา (บาท / หน่วย kWh)
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                step="0.1"
                min={0}
                max={50}
                value={rateDraft}
                onChange={(e) => setRateDraft(e.target.value)}
                className="w-24 px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
              />
              <span className="text-xs text-slate-500">บาท/kWh</span>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                {rateSaved ? 'บันทึกแล้ว' : 'บันทึก'}
              </button>
            </div>
          </form>
        </div>
      ) : subTab === 'apk' ? (
        <div className="space-y-5">
          {/* Option 1: Instant PWA Install */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 max-w-2xl">
              <h3 className="text-sm font-semibold text-slate-900 inline-flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-amber-600" />
                วิธีที่ 1: ติดตั้งลงมือถือทันที (แนะนำ · ไม่ต้องรอไฟล์ .apk)
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                LumiNode รองรับมาตรฐาน <strong>PWA</strong> เต็มรูปแบบแล้ว กดปุ่มติดตั้งด้านขวาบน Android (Chrome) หรือ iPhone (Safari) จะได้ไอคอนแอปบนหน้าจอหลัก เปิดเต็มจอ และรองรับล็อกอิน Google ได้ปกติทันที
              </p>
            </div>
            <PWAInstallButton variant="card" />
          </div>

          {/* Option 2: PWABuilder (Real signed APK download) */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-sm text-slate-700 leading-relaxed">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold text-slate-900">
                วิธีที่ 2: ดาวน์โหลดไฟล์ .apk ฟรีผ่าน PWABuilder (ง่ายที่สุด)
              </h3>
              <a
                href="https://www.pwabuilder.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-900 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                เปิด PWABuilder
              </a>
            </div>
            <ol className="list-decimal list-inside space-y-1.5 text-xs sm:text-sm text-slate-600">
              <li>เผยแพร่เว็บแอปนี้ให้มีลิงก์ HTTPS (เช่น GitHub Pages หรือลิงก์แชร์ของแอป)</li>
              <li>เปิดเว็บ <strong>pwabuilder.com</strong> แล้ววาง URL ของแอป → กด <strong>Start</strong></li>
              <li>ระบบจะตรวจพบ <code className="font-mono text-slate-900">manifest.webmanifest</code> และไอคอน 512×512 ของ LumiNode อัตโนมัติ</li>
              <li>กด <strong>Package for stores</strong> → เลือก <strong>Android</strong> → กด <strong>Generate Package</strong></li>
              <li>แตกไฟล์ ZIP ที่โหลดได้ จะพบไฟล์ <strong>.apk</strong> พร้อมติดตั้งลงมือถือ Android ได้ทันที (ใช้เทคโนโลยี TWA ทำให้ <strong>Google Sign-In ใช้งานได้สมบูรณ์</strong>)</li>
            </ol>
            <div className="flex items-start gap-2 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
              <span>
                อย่าลืมเพิ่มโดเมนที่ใช้โฮสต์แอป (เช่น <code className="font-mono">&lt;username&gt;.github.io</code>) ใน Firebase Console → Authentication → Settings → Authorized domains เพื่อให้ล็อกอิน Google บนมือถือได้
              </span>
            </div>
          </div>

          {/* Option 3: GitHub Actions APK Builder */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="font-mono text-xs text-slate-200">
                  .github/workflows/build-apk.yml
                </span>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  วิธีที่ 3: สั่ง Build ไฟล์ luminode-android-apk บน GitHub Actions (แท็บ Actions → Build Android APK → Run workflow)
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => copyText(APK_WORKFLOW_YAML, 'apk-yml')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-md cursor-pointer"
                >
                  {copiedId === 'apk-yml' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedId === 'apk-yml' ? 'คัดลอกแล้ว' : 'คัดลอก YAML'}
                </button>
                <button
                  type="button"
                  onClick={() => downloadFile(APK_WORKFLOW_YAML, 'build-apk.yml')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-900 bg-amber-400 hover:bg-amber-300 rounded-md cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  ดาวน์โหลด
                </button>
              </div>
            </div>
            <pre className="p-4 text-[12px] leading-relaxed font-mono text-slate-200 overflow-x-auto max-h-[420px]">
              {APK_WORKFLOW_YAML}
            </pre>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-sm text-slate-700 leading-relaxed">
            <h3 className="font-semibold text-slate-900">
              ขั้นตอนนำเว็บแอปขึ้น GitHub Pages (Hosting ฟรี)
            </h3>
            <ol className="list-decimal list-inside space-y-1.5 text-xs sm:text-sm text-slate-600">
              <li>สร้าง Repository ใหม่บน GitHub (เช่น <code className="font-mono text-slate-900">luminode-esp8266</code>)</li>
              <li>นำไฟล์โปรเจกต์นี้ Push ขึ้น branch <code className="font-mono text-slate-900">main</code> โดยวางไฟล์ Workflow ด้านล่างไว้ที่ <code className="font-mono text-slate-900">.github/workflows/deploy.yml</code></li>
              <li>เปลี่ยน <code className="font-mono text-slate-900">YOUR_REPO_NAME</code> ในไฟล์ Workflow ให้ตรงกับชื่อ Repository ของคุณ</li>
              <li>ไปที่ GitHub Settings → Pages → เปลี่ยน Source เป็น <strong>GitHub Actions</strong></li>
              <li>ไปที่ Firebase Console → Authentication → Settings → Authorized domains → เพิ่มโดเมน <code className="font-mono text-slate-900">&lt;username&gt;.github.io</code></li>
            </ol>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-3">
              <span className="font-mono text-xs text-slate-300">
                .github/workflows/deploy.yml
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => copyText(GITHUB_WORKFLOW_YAML, 'yml')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-md cursor-pointer"
                >
                  {copiedId === 'yml' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedId === 'yml' ? 'คัดลอกแล้ว' : 'คัดลอก YAML'}
                </button>
                <button
                  type="button"
                  onClick={() => downloadFile(GITHUB_WORKFLOW_YAML, 'deploy.yml')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-900 bg-amber-400 hover:bg-amber-300 rounded-md cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  ดาวน์โหลด
                </button>
              </div>
            </div>
            <pre className="p-4 text-[12px] leading-relaxed font-mono text-slate-200 overflow-x-auto">
              {GITHUB_WORKFLOW_YAML}
            </pre>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-3">
              <span className="font-mono text-xs text-slate-300">
                คำสั่ง Git สำหรับอัปโหลดขึ้น GitHub
              </span>
              <button
                type="button"
                onClick={() => copyText(GIT_COMMANDS_SNIPPET, 'git')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-md cursor-pointer"
              >
                {copiedId === 'git' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedId === 'git' ? 'คัดลอกแล้ว' : 'คัดลอกคำสั่ง'}
              </button>
            </div>
            <pre className="p-4 text-[12px] leading-relaxed font-mono text-slate-200 overflow-x-auto">
              {GIT_COMMANDS_SNIPPET}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
