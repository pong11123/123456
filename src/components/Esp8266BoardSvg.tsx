import { PinChannel } from '../types';

interface Props {
  pins: PinChannel[];
  selectedPinKey: string | null;
  onSelectPin: (pin: PinChannel) => void;
  adcValue: number;
}

const LEFT_ROWS = [
  { label: 'A0', sub: 'ADC0', pinKey: 'A0' },
  { label: 'RSV', sub: 'NC', pinKey: null },
  { label: 'RSV', sub: 'NC', pinKey: null },
  { label: 'SD3', sub: 'FLASH', pinKey: null },
  { label: 'SD2', sub: 'FLASH', pinKey: null },
  { label: 'SD1', sub: 'FLASH', pinKey: null },
  { label: 'CMD', sub: 'FLASH', pinKey: null },
  { label: 'SD0', sub: 'FLASH', pinKey: null },
  { label: 'CLK', sub: 'FLASH', pinKey: null },
  { label: 'GND', sub: '0V', pinKey: null },
  { label: '3V3', sub: '3.3V', pinKey: null },
];

const RIGHT_ROWS = [
  { label: 'D0', sub: 'GPIO16', pinKey: 'D0' },
  { label: 'D1', sub: 'GPIO5', pinKey: 'D1' },
  { label: 'D2', sub: 'GPIO4', pinKey: 'D2' },
  { label: 'D3', sub: 'GPIO0', pinKey: 'D3' },
  { label: 'D4', sub: 'GPIO2', pinKey: 'D4' },
  { label: 'D5', sub: 'GPIO14', pinKey: 'D5' },
  { label: 'D6', sub: 'GPIO12', pinKey: 'D6' },
  { label: 'D7', sub: 'GPIO13', pinKey: 'D7' },
  { label: 'D8', sub: 'GPIO15', pinKey: 'D8' },
  { label: 'RX', sub: 'GPIO3', pinKey: 'RX' },
  { label: 'TX', sub: 'GPIO1', pinKey: 'TX' },
];

export function Esp8266BoardSvg({
  pins,
  selectedPinKey,
  onSelectPin,
  adcValue,
}: Props) {
  const byKey = new Map<string, PinChannel>();
  pins.forEach((p) => byKey.set(p.pinKey, p));

  const getPinColor = (pin?: PinChannel) => {
    if (!pin) return '#334155';
    if (pin.pinKey === 'A0') return '#0EA5E9';
    if (pin.mode === 'DISABLED') return '#475569';
    if (pin.state) return '#F59E0B';
    return '#64748B';
  };

  return (
    <div className="bg-slate-900 text-slate-100 rounded-xl border border-slate-800 p-5 flex flex-col gap-4 h-full">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-white tracking-wide">
            แผนผังขา NodeMCU ESP8266
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            คลิกที่ขาบนบอร์ดเพื่อตั้งค่าโหมดรีเลย์หรือปรับสถานะทันที
          </p>
        </div>
        <span className="font-mono text-xs tabular-nums text-slate-300 shrink-0">
          A0: {adcValue}
        </span>
      </div>

      <div className="flex-1 flex items-center justify-center py-1">
        <svg
          viewBox="0 0 360 390"
          className="w-full max-w-[330px] h-auto select-none"
          role="img"
          aria-label="แผนผังขาบอร์ด ESP8266 NodeMCU แบบโต้ตอบได้"
        >
          {/* PCB Body */}
          <rect
            x="92"
            y="14"
            width="176"
            height="356"
            rx="16"
            fill="#141C2B"
            stroke="#334155"
            strokeWidth="1.5"
          />

          {/* PCB Wi-Fi Antenna trace */}
          <path
            d="M126 30 h14 v16 h10 v-16 h12 v16 h10 v-16 h12 v16 h10 v-16 h12 v16 h10 v-16 h14"
            fill="none"
            stroke="#B49A5A"
            strokeWidth="2.5"
            strokeLinecap="square"
          />

          {/* ESP-12E Metallic RF Shield */}
          <rect
            x="120"
            y="60"
            width="120"
            height="120"
            rx="6"
            fill="#1E293B"
            stroke="#64748B"
            strokeWidth="1.2"
          />
          <rect
            x="128"
            y="68"
            width="104"
            height="104"
            rx="3"
            fill="#0F172A"
            stroke="#475569"
            strokeWidth="1"
          />
          <text
            x="180"
            y="112"
            textAnchor="middle"
            fill="#E2E8F0"
            fontSize="13"
            fontWeight="600"
            fontFamily="JetBrains Mono, monospace"
          >
            ESP-12E
          </text>
          <text
            x="180"
            y="130"
            textAnchor="middle"
            fill="#94A3B8"
            fontSize="9.5"
            fontFamily="JetBrains Mono, monospace"
          >
            80 MHz · Wi-Fi
          </text>
          <text
            x="180"
            y="146"
            textAnchor="middle"
            fill="#F59E0B"
            fontSize="9"
            fontFamily="JetBrains Mono, monospace"
          >
            {pins.filter((p) => p.state && p.pinKey !== 'A0').length}/11 เปิดอยู่
          </text>

          {/* CP2102 Chip & Regulator silhouette */}
          <rect x="155" y="218" width="50" height="46" rx="4" fill="#0B1120" stroke="#334155" />
          <text
            x="180"
            y="244"
            textAnchor="middle"
            fill="#64748B"
            fontSize="8.5"
            fontFamily="JetBrains Mono, monospace"
          >
            UART
          </text>

          {/* Reset & Flash Buttons */}
          <rect x="118" y="316" width="22" height="16" rx="3" fill="#334155" />
          <circle cx="129" cy="324" r="4" fill="#94A3B8" />
          <text x="129" y="309" textAnchor="middle" fill="#64748B" fontSize="7.5" fontFamily="JetBrains Mono, monospace">
            RST
          </text>

          <rect x="220" y="316" width="22" height="16" rx="3" fill="#334155" />
          <circle cx="231" cy="324" r="4" fill="#94A3B8" />
          <text x="231" y="309" textAnchor="middle" fill="#64748B" fontSize="7.5" fontFamily="JetBrains Mono, monospace">
            FLASH
          </text>

          {/* Micro-USB connector */}
          <rect
            x="156"
            y="346"
            width="48"
            height="28"
            rx="3"
            fill="#94A3B8"
            stroke="#475569"
          />
          <rect x="166" y="352" width="28" height="10" rx="1" fill="#334155" />

          {/* Left Header Pins */}
          {LEFT_ROWS.map((row, idx) => {
            const y = 44 + idx * 27;
            const pin = row.pinKey ? byKey.get(row.pinKey) : undefined;
            const isSelected = Boolean(pin && selectedPinKey === pin.pinKey);
            const interactive = Boolean(pin);
            const color = getPinColor(pin);

            return (
              <g
                key={`L-${idx}`}
                onClick={() => pin && onSelectPin(pin)}
                className={interactive ? 'cursor-pointer' : ''}
                role={interactive ? 'button' : undefined}
                tabIndex={interactive ? 0 : undefined}
                onKeyDown={(e) => {
                  if (pin && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onSelectPin(pin);
                  }
                }}
              >
                {isSelected && (
                  <rect
                    x="10"
                    y={y - 11}
                    width="102"
                    height="22"
                    rx="4"
                    fill="#1E293B"
                    stroke="#0EA5E9"
                    strokeWidth="1"
                  />
                )}
                <line x1="80" y1={y} x2="104" y2={y} stroke="#475569" strokeWidth="1" />
                <circle
                  cx="104"
                  cy={y}
                  r={interactive ? 5.5 : 4}
                  fill={color}
                  stroke={isSelected ? '#FFFFFF' : '#0F172A'}
                  strokeWidth="1.5"
                />
                <text
                  x="74"
                  y={y - 1}
                  textAnchor="end"
                  fill={interactive ? '#F8FAFC' : '#64748B'}
                  fontSize="10"
                  fontWeight={interactive ? '600' : '400'}
                  fontFamily="JetBrains Mono, monospace"
                >
                  {row.label}
                </text>
                <text
                  x="74"
                  y={y + 8}
                  textAnchor="end"
                  fill={interactive ? '#38BDF8' : '#475569'}
                  fontSize="7.5"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {row.sub}
                </text>
              </g>
            );
          })}

          {/* Right Header Pins (D0-D8, RX, TX) */}
          {RIGHT_ROWS.map((row, idx) => {
            const y = 44 + idx * 27;
            const pin = byKey.get(row.pinKey);
            const isSelected = Boolean(pin && selectedPinKey === pin.pinKey);
            const color = getPinColor(pin);
            const isOn = Boolean(pin?.state && pin.mode !== 'DISABLED');

            return (
              <g
                key={`R-${row.pinKey}`}
                onClick={() => pin && onSelectPin(pin)}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (pin && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onSelectPin(pin);
                  }
                }}
              >
                {isSelected && (
                  <rect
                    x="246"
                    y={y - 11}
                    width="106"
                    height="22"
                    rx="4"
                    fill="#1E293B"
                    stroke="#F59E0B"
                    strokeWidth="1"
                  />
                )}
                {isOn && (
                  <circle cx="256" cy={y} r="9" fill="#F59E0B" opacity="0.24" />
                )}
                <line x1="256" y1={y} x2="280" y2={y} stroke="#475569" strokeWidth="1" />
                <circle
                  cx="256"
                  cy={y}
                  r="5.5"
                  fill={color}
                  stroke={isSelected ? '#FFFFFF' : '#0F172A'}
                  strokeWidth="1.5"
                />
                <text
                  x="286"
                  y={y - 1}
                  textAnchor="start"
                  fill={isOn ? '#FCD34D' : pin?.mode === 'DISABLED' ? '#64748B' : '#F8FAFC'}
                  fontSize="10.5"
                  fontWeight="600"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {row.label}
                </text>
                <text
                  x="286"
                  y={y + 8}
                  textAnchor="start"
                  fill="#94A3B8"
                  fontSize="7.5"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {row.sub}
                  {pin?.mode === 'DISABLED' ? ' · ปิด' : pin?.state ? ' · ON' : ''}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Compact legend without pill boxes */}
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[11px] text-slate-400 border-t border-slate-800 pt-3">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
          เปิดไฟ (ON)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-slate-500 inline-block" />
          ปิดไฟ (OFF)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-sky-500 inline-block" />
          อินพุต ADC
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-slate-700 border border-slate-500 inline-block" />
          ปิดใช้งานขา
        </span>
      </div>
    </div>
  );
}
