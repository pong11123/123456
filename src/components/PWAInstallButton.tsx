import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface Props {
  variant?: 'header' | 'card';
  onOpenApkGuide?: () => void;
}

export function PWAInstallButton({ variant = 'header', onOpenApkGuide }: Props) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const buttonClass =
    variant === 'card'
      ? 'inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer'
      : 'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer';

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClass}>
        {isIOS ? (
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <Download className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>
          {isInstallable
            ? 'ติดตั้งแอป'
            : isIOS
              ? 'ติดตั้งบน iOS'
              : variant === 'card'
                ? 'ติดตั้งลงมือถือ'
                : 'ติดตั้งแอป'}
        </span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl border border-slate-200 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {isIOS
                    ? 'ติดตั้ง LumiNode บน iPhone / iPad'
                    : 'ติดตั้งแอป LumiNode ลงเครื่อง'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  ใช้งานเต็มหน้าจอเหมือนแอปจริง ไม่ต้องเปิดแถบเบราว์เซอร์
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="list-decimal list-inside space-y-2 text-xs text-slate-700 leading-relaxed">
                <li>เปิดหน้านี้ด้วยเบราว์เซอร์ <strong>Safari</strong></li>
                <li>แตะปุ่ม <strong>แชร์ (Share)</strong> ด้านล่างหน้าจอ</li>
                <li>เลื่อนลงแล้วเลือก <strong>เพิ่มไปยังหน้าจอโฮม (Add to Home Screen)</strong></li>
                <li>กด <strong>เพิ่ม (Add)</strong> เพื่อสร้างไอคอนแอป</li>
              </ol>
            ) : (
              <ol className="list-decimal list-inside space-y-2 text-xs text-slate-700 leading-relaxed">
                <li>เปิดลิงก์เว็บนี้บน <strong>Chrome (Android)</strong></li>
                <li>แตะปุ่มเมนู <strong>⋮</strong> มุมขวาบน</li>
                <li>เลือก <strong>ติดตั้งแอป (Install app)</strong> หรือ <strong>เพิ่มลงหน้าจอหลัก</strong></li>
              </ol>
            )}

            <div className="flex flex-col gap-2 pt-1">
              {onOpenApkGuide && (
                <button
                  type="button"
                  onClick={() => {
                    setShowGuide(false);
                    onOpenApkGuide();
                  }}
                  className="w-full py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                >
                  ดูวิธีสร้างไฟล์ติดตั้ง Android (.apk)
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                ปิด
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
