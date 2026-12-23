import { Cpu, Clock, History, ShieldCheck, ArrowRight } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { ThemePicker } from './ThemePicker';
import { ThemeAccent, ThemeMode, ThemePreference } from '../hooks/useTheme';

interface Props {
  onSignIn: () => Promise<void>;
  loading: boolean;
  error: string | null;
  theme?: ThemePreference;
  onChangeMode?: (mode: ThemeMode) => void;
  onChangeAccent?: (accent: ThemeAccent) => void;
}

export function SignInScreen({
  onSignIn,
  loading,
  error,
  theme,
  onChangeMode,
  onChangeAccent,
}: Props) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Clean 3-zone top bar */}
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-8">
        <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-display">
          LumiNode
        </span>
        <nav className="hidden md:flex items-center gap-7 text-sm text-slate-600">
          <a href="#features" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            ความสามารถ
          </a>
          <a href="#hardware" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            การรองรับขา
          </a>
          <a href="#hosting" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            Firebase &amp; GitHub
          </a>
        </nav>
        <div className="flex items-center gap-2 shrink-0">
          {theme && onChangeMode && onChangeAccent && (
            <ThemePicker
              theme={theme}
              onChangeMode={onChangeMode}
              onChangeAccent={onChangeAccent}
            />
          )}
          <PWAInstallButton variant="header" />
          <button
            type="button"
            onClick={onSignIn}
            disabled={loading}
            className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            เข้าสู่ระบบ
          </button>
        </div>
      </header>

      {/* Main split hero */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-8 md:py-12 space-y-16">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-xs font-medium text-amber-700 tracking-wide">
              ESP8266 NodeMCU · Firebase Firestore · GitHub Hosting
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-slate-900 leading-[1.15] tracking-tight">
              ควบคุมไฟอัจฉริยะครบทุกขา GPIO ผ่านเว็บแบบเรียลไทม์
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              บริหารจัดการบอร์ด ESP8266 ตั้งแต่ขา D0 ถึง D8 รวมถึง RX, TX และเซนเซอร์ A0
              พร้อมประวัติการเปิด-ปิดย้อนหลัง ระบบตั้งเวลาอัตโนมัติ และตัวสร้างโค้ด Arduino
              ที่เชื่อมฐานข้อมูล Firebase ของคุณได้ทันที
            </p>

            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={onSignIn}
                disabled={loading}
                className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <span>{loading ? 'กำลังเชื่อมต่อบัญชี...' : 'เข้าสู่ระบบด้วย Google'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <span className="text-xs text-slate-500">
                แยกข้อมูลส่วนตัวต่อบัญชีอย่างปลอดภัย
              </span>
            </div>
          </div>

          <div className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 min-h-[300px] lg:min-h-[420px]">
            <img
              src={`${import.meta.env.BASE_URL}src/assets/images/nodemcu_hero_banner_1797310420682.jpg`}
              alt="ห้องนั่งเล่นบ้านอัจฉริยะพร้อมระบบไฟโทนอบอุ่น"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/10 to-transparent" />
            <div className="absolute bottom-0 inset-x-0 p-6 text-white">
              <p className="text-sm font-semibold">
                ซิงค์สถานะข้ามมือถือและคอมพิวเตอร์ทันที
              </p>
              <p className="text-xs text-slate-300 mt-1">
                11 ขาเอาต์พุตดิจิทัล / PWM · 1 ช่องอ่านค่าแสง Analog A0
              </p>
            </div>
          </div>
        </section>

        {/* Full-width 4-column capability strip */}
        <section
          id="features"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 border-t border-slate-200 pt-10"
        >
          <div className="space-y-2">
            <Cpu className="w-5 h-5 text-slate-800" />
            <h2 className="text-sm font-semibold text-slate-900">ครบทุกขา ESP8266</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              รองรับ D0–D8, RX, TX และ A0 พร้อมแจ้งเตือนขามีเงื่อนไขตอนบูตและสลับ Active LOW/HIGH
            </p>
          </div>
          <div className="space-y-2">
            <Clock className="w-5 h-5 text-slate-800" />
            <h2 className="text-sm font-semibold text-slate-900">ตั้งเวลาและฉากแสง</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              ตั้งเวลาเปิด-ปิดแยกวันในสัปดาห์ พร้อมปุ่มฉากแสง เช่น กลับถึงบ้าน เข้านอน และออกจากบ้าน
            </p>
          </div>
          <div className="space-y-2">
            <History className="w-5 h-5 text-slate-800" />
            <h2 className="text-sm font-semibold text-slate-900">ประวัติและประมาณค่าไฟ</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              บันทึกทุกคำสั่งแบบแก้ไขไม่ได้ พร้อมกราฟความถี่การใช้งานและการประเมินกำลังไฟ (วัตต์)
            </p>
          </div>
          <div className="space-y-2">
            <ShieldCheck className="w-5 h-5 text-slate-800" />
            <h2 className="text-sm font-semibold text-slate-900">พร้อมโฮสต์บน GitHub</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              มีไฟล์โค้ดเฟิร์มแวร์ Arduino (.ino) และไฟล์ GitHub Actions สำหรับ Deploy เว็บแอปได้ทันที
            </p>
          </div>
        </section>

        {/* Hardware & Deployment preview */}
        <section
          id="hardware"
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center border-t border-slate-200 pt-10 pb-6"
        >
          <div className="lg:col-span-5 rounded-xl overflow-hidden border border-slate-200 bg-white">
            <img
              src={`${import.meta.env.BASE_URL}src/assets/images/esp8266_hardware_card_1797310421265.jpg`}
              alt="บอร์ด ESP8266 NodeMCU คู่กับโมดูลรีเลย์ 4 ช่อง"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover aspect-[4/3]"
            />
          </div>
          <div className="lg:col-span-7 space-y-4" id="hosting">
            <h2 className="text-2xl font-bold text-slate-900">
              เชื่อมต่อฮาร์ดแวร์จริงด้วยชุดคำสั่งที่จัดเตรียมไว้ให้
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              เมื่อเข้าสู่ระบบ คุณสามารถสร้างบอร์ด ESP8266 และตั้งชื่อทุกขาตามห้องจริงในบ้าน
              จากนั้นคัดลอกโค้ด Arduino ที่ระบุ Project ID, Database ID และตารางเวลาอัตโนมัติให้อัตโนมัติ
              รวมถึงไฟล์ GitHub Actions Workflow สำหรับเผยแพร่หน้าเว็บบน GitHub Pages ฟรี
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 text-xs text-slate-700">
              <div className="border-t border-slate-300 pt-2">
                <p className="font-mono font-semibold text-slate-900">5 ขาเสถียร</p>
                <p className="text-slate-500 mt-0.5">D1, D2, D5, D6, D7</p>
              </div>
              <div className="border-t border-slate-300 pt-2">
                <p className="font-mono font-semibold text-slate-900">4 ขาระวังบูต</p>
                <p className="text-slate-500 mt-0.5">D0, D3, D4, D8</p>
              </div>
              <div className="border-t border-slate-300 pt-2">
                <p className="font-mono font-semibold text-slate-900">2 Serial + 1 ADC</p>
                <p className="text-slate-500 mt-0.5">RX, TX และ A0</p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 py-5 px-6 text-center text-xs text-slate-500">
        LumiNode · ระบบควบคุมไฟ ESP8266 Smart Light Control
      </footer>
    </div>
  );
}
