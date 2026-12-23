import { Settings2, Power } from 'lucide-react';
import { PinChannel } from '../types';
import { PIN_SPEC_MAP, SAFETY_LABELS } from '../lib/esp8266Pins';

interface Props {
  pins: PinChannel[];
  onTogglePin: (pin: PinChannel, nextState: boolean) => Promise<void>;
  onConfigurePin: (pin: PinChannel) => void;
}

export function PinsTableView({ pins, onTogglePin, onConfigurePin }: Props) {
  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            ตารางจัดการขา ESP8266 ครบทั้ง 12 ช่อง
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            ตรวจสอบข้อควรระวังตอนบูต โหมดรีเลย์ และเปิดใช้งานขาเพิ่มเติม (D0–D8, RX, TX, A0)
          </p>
        </div>
        <p className="text-xs text-slate-500 font-mono tabular-nums">
          เปิดใช้งาน {pins.filter((p) => p.mode !== 'DISABLED').length} / {pins.length} ขา
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-3 px-4">ขา / GPIO</th>
                <th className="py-3 px-4">ชื่อช่องควบคุม</th>
                <th className="py-3 px-4">โหมด &amp; ตรรกะ</th>
                <th className="py-3 px-4">ระดับความปลอดภัยตอนบูต</th>
                <th className="py-3 px-4 text-right">กำลังไฟ</th>
                <th className="py-3 px-4 text-right">สถานะ / จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {pins.map((pin) => {
                const spec = PIN_SPEC_MAP[pin.pinKey];
                const isAnalog = pin.pinKey === 'A0';
                const isDisabled = pin.mode === 'DISABLED';
                const tierColor =
                  pin.safetyTier === 'SAFE'
                    ? 'text-emerald-700'
                    : pin.safetyTier === 'CAUTION'
                    ? 'text-amber-700'
                    : pin.safetyTier === 'SERIAL'
                    ? 'text-red-700'
                    : 'text-sky-700';

                return (
                  <tr
                    key={pin.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                      <span className="font-semibold text-slate-900">
                        {pin.pinKey}
                      </span>
                      <span className="text-xs text-slate-400 ml-2">
                        GPIO{pin.gpio}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{pin.name}</p>
                      <p className="text-xs text-slate-500">{pin.room}</p>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-700">
                      <p className="font-medium">
                        {pin.mode === 'OUTPUT'
                          ? 'Digital Relay'
                          : pin.mode === 'PWM'
                          ? `PWM Dimmer (${pin.brightness}%)`
                          : pin.mode === 'INPUT_ADC'
                          ? 'Analog Input'
                          : 'ปิดใช้งาน'}
                      </p>
                      <p className="text-slate-500 mt-0.5">
                        {isAnalog
                          ? '0–3.3V Input'
                          : `${pin.activeLogic === 'ACTIVE_LOW' ? 'Active LOW' : 'Active HIGH'} · บูต: ${pin.bootState}`}
                      </p>
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <p className={`text-xs font-semibold ${tierColor}`}>
                        {SAFETY_LABELS[pin.safetyTier]}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 leading-snug">
                        {spec.bootBehavior}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                      {isAnalog ? '—' : `${pin.wattage} W`}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {!isAnalog && (
                          <button
                            type="button"
                            disabled={isDisabled || pin.locked}
                            onClick={() => onTogglePin(pin, !pin.state)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                              pin.state && !isDisabled
                                ? 'bg-amber-500 text-white hover:bg-amber-600'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" />
                            {pin.state && !isDisabled ? 'ON' : 'OFF'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onConfigurePin(pin)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 cursor-pointer"
                        >
                          <Settings2 className="w-3.5 h-3.5" />
                          ตั้งค่า
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Hardware wiring note */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2 text-xs text-slate-600 leading-relaxed">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5">
          <p className="font-semibold text-slate-900">ขาแนะนำสำหรับรีเลย์หลัก</p>
          <p>
            ใช้ D1 (GPIO5), D2 (GPIO4), D5 (GPIO14), D6 (GPIO12) และ D7 (GPIO13)
            เป็นอันดับแรก เพราะไม่ขัดขวางการบูตและรองรับทั้ง Digital ON/OFF และ PWM
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5">
          <p className="font-semibold text-slate-900">การต่อขา D0, D3, D4, D8</p>
          <p>
            D0 ไม่รองรับ PWM · D3 และ D4 ต้องไม่ถูกดึงลง GND ตอนเปิดเครื่อง · D8 ต้องเป็น LOW ตอนบูต
            แนะนำให้ใช้บอร์ดรีเลย์ที่มี Optocoupler แยกสัญญาณ
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5">
          <p className="font-semibold text-slate-900">การเปิดใช้ครบ 11 ขา (RX / TX)</p>
          <p>
            เมื่อเปิดโหมด RX หรือ TX ในหน้านี้ ตัวสร้างโค้ดเฟิร์มแวร์จะปิดคำสั่ง{' '}
            <code className="font-mono text-slate-800">Serial.begin()</code> ให้อัตโนมัติ
            เพื่อไม่ให้สัญญาณชนกัน
          </p>
        </div>
      </div>
    </div>
  );
}
