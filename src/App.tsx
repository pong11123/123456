import { useEffect, useState, useCallback } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  LayoutGrid,
  Cpu,
  Clock,
  History,
  Code2,
  Server,
  Plus,
  LogOut,
  Menu,
  X,
  Thermometer,
} from 'lucide-react';
import {
  auth,
  consumeRedirectSignIn,
  formatAuthError,
  isAuthorizedOwnerEmail,
  signInWithGoogle,
  signOutUser,
} from './lib/firebase';
import {
  ensureUserProfile,
  updateElectricityRate,
  subscribeDevices,
  subscribePins,
  subscribeScenes,
  subscribeSchedules,
  subscribeLogs,
  createDeviceWithAllPins,
  updateDeviceInfo,
  updateDeviceDhtPin,
  saveThermostatConfig,
  simulateDeviceHeartbeat,
  deleteDeviceCascade,
  togglePinState,
  setPinBrightness,
  togglePinLock,
  updatePinConfig,
  setMasterPinsState,
  applyScene,
  saveCurrentAsScene,
  deleteScene,
  createSchedule,
  toggleScheduleEnabled,
  deleteSchedule,
  clearDeviceLogs,
} from './lib/firestoreService';
import {
  ActiveTab,
  ActivityLog,
  BoardType,
  Device,
  LightingScene,
  PinChannel,
  ScheduleRule,
  UserProfile,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SignInScreen } from './components/SignInScreen';
import { OverviewView } from './components/OverviewView';
import { ThermostatView } from './components/ThermostatView';
import { PinsTableView } from './components/PinsTableView';
import { SchedulesView } from './components/SchedulesView';
import { HistoryView } from './components/HistoryView';
import { FirmwareView } from './components/FirmwareView';
import { DevicesView } from './components/DevicesView';
import { PinConfigModal } from './components/PinConfigModal';
import { DeviceModal } from './components/DeviceModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ThemePicker } from './components/ThemePicker';
import { useTheme } from './hooks/useTheme';

const NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  icon: typeof LayoutGrid;
}> = [
  { id: 'dashboard', label: 'แผงควบคุมไฟ', icon: LayoutGrid },
  { id: 'thermostat', label: 'ควบคุมอุณหภูมิ', icon: Thermometer },
  { id: 'pins', label: 'ขา GPIO ทั้งหมด', icon: Cpu },
  { id: 'schedules', label: 'ตั้งเวลาอัตโนมัติ', icon: Clock },
  { id: 'history', label: 'ประวัติย้อนหลัง', icon: History },
  { id: 'firmware', label: 'โค้ด & แอป APK', icon: Code2 },
  { id: 'devices', label: 'จัดการอุปกรณ์', icon: Server },
];

function WorkspaceApp() {
  const { theme, setMode, setAccent } = useTheme();
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [firmwareSubTab, setFirmwareSubTab] = useState<'arduino' | 'github' | 'apk'>('arduino');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [devices, setDevices] = useState<Device[]>([]);
  const [devicesLoaded, setDevicesLoaded] = useState(false);
  const [activeDeviceId, setActiveDeviceId] = useState<string | null>(null);

  const [pins, setPins] = useState<PinChannel[]>([]);
  const [scenes, setScenes] = useState<LightingScene[]>([]);
  const [schedules, setSchedules] = useState<ScheduleRule[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);

  const [selectedPinKey, setSelectedPinKey] = useState<string | null>(null);
  const [configPin, setConfigPin] = useState<PinChannel | null>(null);
  const [deviceModalOpen, setDeviceModalOpen] = useState(false);
  const [editingDevice, setEditingDevice] = useState<Device | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const [creatingStarter, setCreatingStarter] = useState(false);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2600);
  }, []);

  // Auth listener + redirect sign-in result handler
  useEffect(() => {
    consumeRedirectSignIn().catch((err) => {
      const msg = formatAuthError(err);
      if (msg) setAuthError(msg);
    });
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (u && !isAuthorizedOwnerEmail(u.email, u.emailVerified)) {
        await signOutUser();
        setUser(null);
        setProfile(null);
        setAuthError('บัญชีนี้ไม่ได้รับอนุญาตให้เข้าใช้งานระบบควบคุมไฟบ้านนี้ (จำกัดสิทธิ์เฉพาะเจ้าของบัญชีที่อนุญาตเท่านั้น)');
        setAuthReady(true);
        return;
      }
      setUser(u);
      setAuthReady(true);
      if (u) {
        setAuthError(null);
        try {
          const prof = await ensureUserProfile(u);
          setProfile(prof);
        } catch (err) {
          setRuntimeError(
            err instanceof Error ? err.message : 'ไม่สามารถโหลดโปรไฟล์ผู้ใช้ได้'
          );
        }
      } else {
        setProfile(null);
        setDevices([]);
        setDevicesLoaded(false);
        setActiveDeviceId(null);
        setPins([]);
        setScenes([]);
        setSchedules([]);
        setLogs([]);
      }
    });
    return unsub;
  }, []);

  const uid = user?.uid ?? null;

  // Subscribe devices list
  useEffect(() => {
    if (!authReady || !uid) return;
    const unsub = subscribeDevices(uid, (list) => {
      setDevices(list);
      setDevicesLoaded(true);
      setActiveDeviceId((prev) => {
        if (prev && list.some((d) => d.id === prev)) return prev;
        return list[0]?.id ?? null;
      });
    });
    return unsub;
  }, [authReady, uid]);

  // Subscribe active device subcollections
  useEffect(() => {
    if (!authReady || !uid || !activeDeviceId) {
      setPins([]);
      setScenes([]);
      setSchedules([]);
      setLogs([]);
      return;
    }
    const unsubPins = subscribePins(uid, activeDeviceId, setPins);
    const unsubScenes = subscribeScenes(uid, activeDeviceId, setScenes);
    const unsubSchedules = subscribeSchedules(uid, activeDeviceId, setSchedules);
    const unsubLogs = subscribeLogs(uid, activeDeviceId, setLogs);
    return () => {
      unsubPins();
      unsubScenes();
      unsubSchedules();
      unsubLogs();
    };
  }, [authReady, uid, activeDeviceId]);

  const handleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = formatAuthError(err);
      if (msg) setAuthError(msg);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
  };

  const activeDevice = devices.find((d) => d.id === activeDeviceId) ?? null;

  const handleQuickCreateStarter = async () => {
    if (!uid) return;
    setCreatingStarter(true);
    try {
      const newId = await createDeviceWithAllPins(uid, {
        name: 'บอร์ดควบคุมไฟหลัก',
        location: 'ชั้น 1 ตู้ไฟหลัก',
        boardType: 'nodemcu_v3',
        notes: 'บอร์ดเริ่มต้นครบทั้ง 12 ขา (D0–D8, RX, TX, A0)',
      });
      setActiveDeviceId(newId);
      showToast('สร้างบอร์ด ESP8266 พร้อมขา GPIO ครบ 12 ขาเรียบร้อย');
    } catch (err) {
      setRuntimeError(err instanceof Error ? err.message : 'สร้างอุปกรณ์ไม่สำเร็จ');
    } finally {
      setCreatingStarter(false);
    }
  };

  const handleDeviceModalSubmit = async (input: {
    name: string;
    location: string;
    boardType: BoardType;
    notes: string;
  }) => {
    if (!uid) return;
    if (editingDevice) {
      await updateDeviceInfo(editingDevice.id, input);
      showToast('อัปเดตข้อมูลบอร์ดเรียบร้อย');
    } else {
      const newId = await createDeviceWithAllPins(uid, input);
      setActiveDeviceId(newId);
      showToast('เพิ่มบอร์ด ESP8266 ใหม่เรียบร้อย');
    }
  };

  const handleTriggerAutoOff = useCallback(
    async (pin: PinChannel) => {
      if (!uid) return;
      await togglePinState(uid, pin, false, 'schedule', `ปิดไฟอัตโนมัติตามนับถอยหลัง`);
      showToast(`ปิดไฟ ${pin.name} ตามเวลาที่ตั้งไว้แล้ว`);
    },
    [uid, showToast]
  );

  if (runtimeError) {
    throw new Error(runtimeError);
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <p className="text-sm text-slate-500">กำลังเชื่อมต่อระบบ...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <SignInScreen
          onSignIn={handleSignIn}
          loading={authLoading}
          error={authError}
          theme={theme}
          onChangeMode={setMode}
          onChangeAccent={setAccent}
        />
        <OfflineIndicator />
      </>
    );
  }

  const currentNavLabel =
    NAV_ITEMS.find((i) => i.id === activeTab)?.label || 'แผงควบคุมไฟ';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-white border-r border-slate-200 sticky top-0 h-screen">
        <div className="px-5 py-5 border-b border-slate-100">
          <span className="text-lg font-bold tracking-tight text-slate-900 font-display">
            LumiNode
          </span>
        </div>

        {/* Active Device Switcher */}
        <div className="px-4 py-4 border-b border-slate-100 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>บอร์ดที่ควบคุม</span>
            <button
              type="button"
              onClick={() => {
                setEditingDevice(null);
                setDeviceModalOpen(true);
              }}
              className="text-slate-600 hover:text-slate-900 cursor-pointer"
              title="เพิ่มบอร์ด ESP8266"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          {devices.length > 0 ? (
            <select
              value={activeDeviceId || ''}
              onChange={(e) => setActiveDeviceId(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 truncate"
            >
              {devices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          ) : (
            <p className="text-xs text-slate-400">ยังไม่มีอุปกรณ์</p>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* User Footer */}
        <div className="p-4 border-t border-slate-100 space-y-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 truncate">
              {profile?.displayName || user.displayName || 'ผู้ใช้'}
            </p>
            <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            ออกจากระบบ
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 lg:hidden flex"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="w-72 bg-white h-full flex flex-col shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <span className="text-lg font-bold tracking-tight text-slate-900 font-display">
                LumiNode
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-500 hover:text-slate-900"
                aria-label="ปิดเมนู"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {devices.length > 0 && (
              <div className="p-4 border-b border-slate-100">
                <select
                  value={activeDeviceId || ''}
                  onChange={(e) => setActiveDeviceId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                >
                  {devices.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-3 text-sm font-medium rounded-lg ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-100">
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg"
              >
                <LogOut className="w-4 h-4" />
                ออกจากระบบ
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900"
              aria-label="เปิดเมนู"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline truncate max-w-[180px]">
                {activeDevice ? activeDevice.name : 'ESP8266'}
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-900 whitespace-nowrap">
                {currentNavLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ThemePicker
              theme={theme}
              onChangeMode={setMode}
              onChangeAccent={setAccent}
            />
            <PWAInstallButton
              variant="header"
              onOpenApkGuide={() => {
                setFirmwareSubTab('apk');
                setActiveTab('firmware');
              }}
            />
            <button
              type="button"
              onClick={() => {
                setEditingDevice(null);
                setDeviceModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              เพิ่มบอร์ด
            </button>
          </div>
        </header>

        {/* Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1400px] w-full mx-auto">
          {!devicesLoaded ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-24 bg-white border border-slate-200 rounded-xl"
                />
              ))}
            </div>
          ) : !activeDevice ? (
            <div className="max-w-xl mx-auto mt-10 bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <img
                src={`${import.meta.env.BASE_URL}src/assets/images/esp8266_hardware_card_1797310421265.jpg`}
                alt="ESP8266 NodeMCU และรีเลย์ 4 ช่อง"
                referrerPolicy="no-referrer"
                className="w-full h-52 object-cover border-b border-slate-100"
              />
              <div className="p-6 text-center space-y-4">
                <h1 className="text-xl font-bold text-slate-900">
                  เริ่มต้นเพิ่มบอร์ด ESP8266 แรกของคุณ
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed">
                  ระบบจะสร้างช่องควบคุมครบทุกขา (D0–D8, RX, TX และเซนเซอร์ A0)
                  พร้อมฉากแสงและตารางตั้งเวลาตัวอย่างลงฐานข้อมูล Firebase ของคุณทันที
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    disabled={creatingStarter}
                    onClick={handleQuickCreateStarter}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    {creatingStarter
                      ? 'กำลังสร้าง 12 ขา...'
                      : 'สร้างบอร์ดเริ่มต้น (12 ขาครบ)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingDevice(null);
                      setDeviceModalOpen(true);
                    }}
                    className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    กำหนดชื่อเอง
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <OverviewView
                  device={activeDevice}
                  pins={pins}
                  scenes={scenes}
                  electricityRate={profile?.electricityRate ?? 4.5}
                  selectedPinKey={selectedPinKey}
                  onSelectPinKey={setSelectedPinKey}
                  onTogglePin={async (pin, nextState) => {
                    if (!uid) return;
                    await togglePinState(uid, pin, nextState);
                  }}
                  onChangeBrightness={async (pin, brightness) => {
                    if (!uid) return;
                    await setPinBrightness(uid, pin, brightness);
                  }}
                  onToggleLock={async (pin, locked) => {
                    if (!uid) return;
                    await togglePinLock(uid, pin, locked);
                    showToast(locked ? `ล็อกขา ${pin.pinKey} แล้ว` : `ปลดล็อกขา ${pin.pinKey} แล้ว`);
                  }}
                  onConfigurePin={(pin) => setConfigPin(pin)}
                  onMasterPower={async (targetState, room) => {
                    if (!uid) return;
                    await setMasterPinsState(uid, activeDevice.id, pins, targetState, room);
                    showToast(targetState ? 'เปิดไฟทั้งหมดเรียบร้อย' : 'ปิดไฟทั้งหมดเรียบร้อย');
                  }}
                  onApplyScene={async (scene) => {
                    if (!uid) return;
                    await applyScene(uid, activeDevice.id, pins, scene);
                    showToast(`เปิดใช้ฉากแสง "${scene.name}" แล้ว`);
                  }}
                  onSaveScene={async (name, description) => {
                    if (!uid) return;
                    await saveCurrentAsScene(uid, activeDevice.id, name, description, pins);
                    showToast(`บันทึกฉาก "${name}" เรียบร้อย`);
                  }}
                  onDeleteScene={async (sceneId) => {
                    await deleteScene(activeDevice.id, sceneId);
                    showToast('ลบฉากแสงแล้ว');
                  }}
                  onSyncHeartbeat={async () => {
                    await simulateDeviceHeartbeat(activeDevice.id, activeDevice.adcValue);
                    showToast('อัปเดตค่า Wi-Fi และเซนเซอร์ A0 แล้ว');
                  }}
                  onOpenDhtSetup={() => {
                    setFirmwareSubTab('arduino');
                    setActiveTab('firmware');
                  }}
                  onOpenThermostat={() => setActiveTab('thermostat')}
                />
              )}

              {activeTab === 'thermostat' && (
                <ThermostatView
                  device={activeDevice}
                  pins={pins}
                  logs={logs}
                  onSaveConfig={async (cfg) => {
                    if (!uid) return;
                    await saveThermostatConfig(uid, activeDevice.id, cfg);
                    showToast('บันทึกการตั้งค่าควบคุมอุณหภูมิแล้ว');
                  }}
                  onOpenFirmware={() => {
                    setFirmwareSubTab('arduino');
                    setActiveTab('firmware');
                  }}
                />
              )}

              {activeTab === 'pins' && (
                <PinsTableView
                  pins={pins}
                  onTogglePin={async (pin, nextState) => {
                    if (!uid) return;
                    await togglePinState(uid, pin, nextState);
                  }}
                  onConfigurePin={(pin) => setConfigPin(pin)}
                />
              )}

              {activeTab === 'schedules' && (
                <SchedulesView
                  pins={pins}
                  schedules={schedules}
                  onCreateSchedule={async (input) => {
                    if (!uid) return;
                    await createSchedule(uid, activeDevice.id, input);
                    showToast('เพิ่มตารางเวลาเรียบร้อย');
                  }}
                  onToggleSchedule={async (scheduleId, enabled) => {
                    await toggleScheduleEnabled(activeDevice.id, scheduleId, enabled);
                  }}
                  onDeleteSchedule={async (scheduleId) => {
                    await deleteSchedule(activeDevice.id, scheduleId);
                    showToast('ลบตารางเวลาแล้ว');
                  }}
                  onTriggerAutoOff={handleTriggerAutoOff}
                />
              )}

              {activeTab === 'history' && (
                <HistoryView
                  logs={logs}
                  onClearLogs={async () => {
                    if (!uid) return;
                    await clearDeviceLogs(uid, activeDevice.id);
                    showToast('ล้างประวัติเรียบร้อย');
                  }}
                />
              )}

              {activeTab === 'firmware' && (
                <FirmwareView
                  device={activeDevice}
                  pins={pins}
                  schedules={schedules}
                  electricityRate={profile?.electricityRate ?? 4.5}
                  initialSubTab={firmwareSubTab}
                  onSubTabChange={setFirmwareSubTab}
                  onUpdateRate={async (rate) => {
                    if (!uid) return;
                    await updateElectricityRate(uid, rate);
                    setProfile((prev) =>
                      prev ? { ...prev, electricityRate: rate } : prev
                    );
                    showToast('บันทึกอัตราค่าไฟแล้ว');
                  }}
                  onUpdateDhtPin={async (dhtPinKey) => {
                    if (!uid) return;
                    await updateDeviceDhtPin(uid, activeDevice.id, pins, dhtPinKey);
                    showToast(
                      dhtPinKey === 'NONE'
                        ? 'ปิดเซนเซอร์ DHT22 แล้ว'
                        : `จองขา ${dhtPinKey} สำหรับ DHT22 เรียบร้อย`
                    );
                  }}
                />
              )}

              {activeTab === 'devices' && (
                <DevicesView
                  devices={devices}
                  activeDeviceId={activeDeviceId}
                  onSelectDevice={(id) => {
                    setActiveDeviceId(id);
                    setActiveTab('dashboard');
                    showToast('สลับบอร์ดควบคุมเรียบร้อย');
                  }}
                  onAddDevice={() => {
                    setEditingDevice(null);
                    setDeviceModalOpen(true);
                  }}
                  onEditDevice={(dev) => {
                    setEditingDevice(dev);
                    setDeviceModalOpen(true);
                  }}
                  onDeleteDevice={async (devId) => {
                    if (!uid) return;
                    await deleteDeviceCascade(uid, devId);
                    showToast('ลบอุปกรณ์ออกจากระบบแล้ว');
                  }}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Modals */}
      <PinConfigModal
        pin={configPin}
        onClose={() => setConfigPin(null)}
        onSave={async (pin, config) => {
          if (!uid) return;
          await updatePinConfig(uid, pin, config);
          showToast(`บันทึกการตั้งค่าขา ${pin.pinKey} แล้ว`);
        }}
      />

      <DeviceModal
        open={deviceModalOpen}
        editingDevice={editingDevice}
        onClose={() => setDeviceModalOpen(false)}
        onSubmit={handleDeviceModalSubmit}
      />

      <OfflineIndicator />

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg bg-slate-900 text-white text-xs font-medium shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
