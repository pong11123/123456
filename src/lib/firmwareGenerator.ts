import { DEFAULT_THERMOSTAT_CONFIG, Device, PinChannel, ScheduleRule } from '../types';
import { firebaseMeta } from './firebase';

export interface FirmwareOptions {
  refreshToken?: string;
  dhtPinKey?: Device['dhtPinKey'];
  setupApPassword?: string;
}

export function generateStrongApPassword(length = 12): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

function escapeCppString(raw: string): string {
  return String(raw || '')
    .replace(/[\r\n]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"');
}

function sanitizeCppComment(raw: string): string {
  return String(raw || '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/\*\//g, '* /')
    .trim()
    .slice(0, 80);
}

export function generateEsp8266Firmware(
  device: Device,
  pins: PinChannel[],
  schedules: ScheduleRule[],
  options: FirmwareOptions = {}
): string {
  const selectedDhtKey = options.dhtPinKey ?? device.dhtPinKey ?? 'NONE';
  const dhtEnabled = selectedDhtKey !== 'NONE';
  const dhtPinSpec = dhtEnabled
    ? pins.find((p) => p.pinKey === selectedDhtKey)
    : undefined;
  const dhtGpio = dhtPinSpec?.gpio ?? 14; // default GPIO14 (D5)

  const activePins = pins.filter(
    (p) =>
      p.pinKey !== 'A0' &&
      p.mode !== 'DISABLED' &&
      (!dhtEnabled || p.pinKey !== selectedDhtKey)
  );
  const usesSerialPins = activePins.some(
    (p) => p.pinKey === 'RX' || p.pinKey === 'TX'
  );
  const enabledSchedules = schedules.filter((s) => s.enabled);
  const refreshTokenValue = (options.refreshToken || '').trim();
  const safeRefreshToken = escapeCppString(refreshTokenValue);
  const escapedOwnerUid = escapeCppString(device.ownerId || '');
  const escapedDeviceId = escapeCppString(device.id || '');
  const safeSetupApPassword = escapeCppString(
    options.setupApPassword && options.setupApPassword.length >= 8
      ? options.setupApPassword
      : generateStrongApPassword(12)
  );
  const safeDeviceNameComment = sanitizeCppComment(device.name);
  const safeLocationComment = sanitizeCppComment(device.location || 'Smart Home');

  const pinStructLines = activePins
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((p) => {
      const modeVal = p.mode === 'PWM' ? 'MODE_PWM' : 'MODE_OUTPUT';
      const activeLow = p.activeLogic === 'ACTIVE_LOW' ? 'true' : 'false';
      const bootOn = p.bootState === 'ON' ? 'true' : 'false';
      return `  { "${escapeCppString(p.pinKey)}", ${p.gpio}, ${modeVal}, ${activeLow}, ${bootOn}, false, ${p.brightness} }, // ${sanitizeCppComment(p.name)} (${sanitizeCppComment(p.room)})`;
    })
    .join('\n');

  const scheduleLines =
    enabledSchedules.length > 0
      ? enabledSchedules
          .map((s) => {
            const daysMask = s.days.reduce((mask, d) => mask | (1 << d), 0);
            return `  { "${escapeCppString(s.pinKey)}", "${escapeCppString(s.action)}", ${s.brightness}, ${s.hour}, ${s.minute}, 0b${daysMask
              .toString(2)
              .padStart(7, '0')}, -1 }, // ${sanitizeCppComment(s.title)}`;
          })
          .join('\n')
      : '  // เพิ่มตารางตั้งเวลาในหน้าเว็บแล้วสร้างโค้ดใหม่อีกครั้ง';

  const dhtLibraryNote = dhtEnabled
    ? `\n *   3. DHT sensor library โดย Adafruit (+ Adafruit Unified Sensor) [สำหรับ DHT22 ขา ${selectedDhtKey}]`
    : '';
  const dhtIncludes = dhtEnabled
    ? `#include <DHT.h>\n`
    : '';
  const tCfg = { ...DEFAULT_THERMOSTAT_CONFIG, ...(device.thermostat || {}) };
  const dhtSetupBlock = dhtEnabled
    ? `// ---------- เซนเซอร์อุณหภูมิ & ความชื้น DHT22 (ต่อขา out เข้า ${selectedDhtKey} / GPIO${dhtGpio}) ----------
#define DHTPIN ${dhtGpio}
#define DHTTYPE DHT22
DHT dht(DHTPIN, DHTTYPE);
float lastTempC = NAN;
float lastHumPct = NAN;
bool hasValidDht = false;
unsigned long lastDhtReadMs = 0;
unsigned long lastDhtOkMs = 0;
unsigned long lastThermoSyncMs = 0;
unsigned long lastFanSwitchMs = 0;
unsigned long lastHeaterSwitchMs = 0;
const unsigned long THERMO_SYNC_INTERVAL_MS = 120000UL; // ซิงค์ค่าควบคุมอุณหภูมิทุก 2 นาที (ประหยัดโควต้า Firestore)
`
    : '';

  return `/*
 * ============================================================
 * LumiNode ESP8266 Smart Light Control Firmware (Firestore Sync)
 * อุปกรณ์: ${safeDeviceNameComment} (${safeLocationComment})
 * บอร์ด: ${sanitizeCppComment(device.boardType)}
 * Device ID: ${sanitizeCppComment(device.id)}
 * Firebase Project: ${sanitizeCppComment(firebaseMeta.projectId)}
 * Database ID: ${sanitizeCppComment(firebaseMeta.firestoreDatabaseId)}
 * ------------------------------------------------------------
 * ไลบรารีที่ต้องติดตั้งใน Arduino IDE:
 *   1. ESP8266 Board Package (v3.1.2+) [มี WiFi/WebServer/DNS/EEPROM ในตัว]
 *   2. ArduinoJson (v7.x) โดย Benoit Blanchon${dhtLibraryNote}
 * ------------------------------------------------------------
 * วิธีย้ายบอร์ดไปเชื่อม Wi-Fi ที่อื่น (ไม่ต้องอัปโหลดโค้ดใหม่!):
 *   - เสียบบอร์ดที่ใหม่ รอ 18 วินาที บอร์ดจะปล่อย Wi-Fi ชื่อ "LumiNode-Setup-XXXX"
 *     (ใช้รหัสผ่าน SETUP_AP_PASSWORD ด้านล่าง) แล้วเปิด http://192.168.4.1
 *   - หากยังอยู่ที่เดิมแต่อยากเปลี่ยน Wi-Fi: กดปุ่ม RST บนบอร์ด 3 ครั้งติดกัน
 *     (แต่ละครั้งห่างไม่เกิน 4 วินาที) บอร์ดจะเข้าโหมดตั้งค่า Wi-Fi ทันที
 * ------------------------------------------------------------
 * คำเตือนความปลอดภัย: ห้ามอัปโหลดไฟล์ .ino ที่มี SETUP_AP_PASSWORD,
 * WIFI_PASSWORD หรือ FIREBASE_REFRESH_TOKEN ขึ้น GitHub แบบ Public
 * ============================================================
 */

#include <ESP8266WiFi.h>
#include <ESP8266HTTPClient.h>
#include <ESP8266WebServer.h>
#include <DNSServer.h>
#include <EEPROM.h>
#include <WiFiClientSecureBearSSL.h>
#include <ArduinoJson.h>
${dhtIncludes}#include <time.h>

${dhtSetupBlock}// ---------- 1) Wi-Fi เริ่มต้น (เว้นว่างได้ แล้วค่อยตั้งผ่านมือถือ) ----------
const char* DEFAULT_WIFI_SSID     = "";
const char* DEFAULT_WIFI_PASSWORD = "";
const char* SETUP_AP_PASSWORD     = "${safeSetupApPassword}"; // รหัสผ่านสุ่มเฉพาะบอร์ดนี้สำหรับโหมดตั้งค่า Wi-Fi

// ---------- 2) ตั้งค่า Firebase Firestore & Auto Token Refresh ----------
const char* FIREBASE_PROJECT_ID    = "${escapeCppString(firebaseMeta.projectId)}";
const char* FIRESTORE_DB_ID        = "${escapeCppString(firebaseMeta.firestoreDatabaseId)}";
const char* FIREBASE_API_KEY       = "${escapeCppString(firebaseMeta.apiKey)}";
const char* FIREBASE_OWNER_UID     = "${escapedOwnerUid}";
const char* DEVICE_ID              = "${escapedDeviceId}";
const char* FIREBASE_REFRESH_TOKEN = "${safeRefreshToken || 'YOUR_FIREBASE_REFRESH_TOKEN'}";

String idToken = "";
unsigned long tokenExpiresAtMs = 0;

// เปิด/ปิด Serial Monitor อัตโนมัติ (ปิดอัตโนมัติเมื่อเปิดใช้ขา RX/TX)
#define USE_SERIAL_LOG ${usesSerialPins ? '0' : '1'}
#if USE_SERIAL_LOG
  #define LOG_PRINT(x)      Serial.print(x)
  #define LOG_PRINTLN(x)    Serial.println(x)
  #define LOG_PRINTF(...)   Serial.printf(__VA_ARGS__)
#else
  #define LOG_PRINT(x)
  #define LOG_PRINTLN(x)
  #define LOG_PRINTF(...)
#endif

// ---------- 3) กำหนดโครงสร้างขา ESP8266 ----------
enum ChannelMode { MODE_OUTPUT, MODE_PWM };

struct PinChannelConfig {
  const char* key;
  uint8_t gpio;
  ChannelMode mode;
  bool activeLow;
  bool bootOn;
  bool currentState;
  uint8_t brightness;
};

PinChannelConfig channels[] = {
${pinStructLines || '  { "D1", 5, MODE_OUTPUT, true, false, false, 100 },'}
};
const size_t CHANNEL_COUNT = sizeof(channels) / sizeof(channels[0]);

// ---------- 4) ตารางเวลาออฟไลน์ (ซิงค์ NTP เวลาประเทศไทย UTC+7) ----------
struct LocalSchedule {
  const char* pinKey;
  const char* action;
  uint8_t brightness;
  uint8_t hour;
  uint8_t minute;
  uint8_t daysMask; // Bit 0 = อาทิตย์ ... Bit 6 = เสาร์
  int lastRunDay;
};

LocalSchedule schedules[] = {
${scheduleLines}
};
const size_t SCHEDULE_COUNT = ${enabledSchedules.length > 0 ? 'sizeof(schedules) / sizeof(schedules[0])' : '0'};

unsigned long lastPollMs = 0;
unsigned long lastHeartbeatMs = 0;
unsigned long quotaPauseUntilMs = 0;
unsigned long quotaBackoffMs = 60000UL;
// ปรับช่วงเวลาให้ประหยัดโควต้า Firebase ฟรี (50,000 reads/วัน):
// 60 วินาที × 11 ขา ≈ 15,840 reads/วัน ต่อ 1 บอร์ด (ลดลงกว่า 95% จากเดิม 2.5 วินาที ≈ 400,000+ reads/วัน)
const unsigned long POLL_INTERVAL_MS = 60000UL;       // ดึงสถานะขา GPIO ทุก 60 วินาที (ถ้าใช้ 1 บอร์ดและต้องการไวขึ้นปรับเป็น 30000UL ได้)
const unsigned long HEARTBEAT_INTERVAL_MS = 60000UL;  // ส่ง RSSI/IP/A0/DHT22 ทุก 60 วินาที

bool isQuotaPaused() {
  return quotaPauseUntilMs != 0 && (long)(millis() - quotaPauseUntilMs) < 0;
}

void triggerQuotaBackoff(const char* tag) {
  quotaPauseUntilMs = millis() + quotaBackoffMs;
  LOG_PRINTF("[%s] HTTP 429 Quota exceeded -> พักการเรียก Firestore %lu วินาที\\n", tag, quotaBackoffMs / 1000UL);
  if (quotaBackoffMs < 300000UL) {
    quotaBackoffMs *= 2;
    if (quotaBackoffMs > 300000UL) quotaBackoffMs = 300000UL;
  }
}

void resetQuotaBackoff() {
  quotaPauseUntilMs = 0;
  quotaBackoffMs = 60000UL;
}

void applyHardwareOutput(PinChannelConfig &ch) {
  if (ch.mode == MODE_PWM) {
    int duty = ch.currentState ? map(ch.brightness, 0, 100, 0, 1023) : 0;
    if (ch.activeLow) {
      duty = 1023 - duty;
    }
    analogWrite(ch.gpio, duty);
  } else {
    bool level = ch.activeLow ? !ch.currentState : ch.currentState;
    digitalWrite(ch.gpio, level ? HIGH : LOW);
  }
}

void initAllPins() {
  analogWriteRange(1023);
  for (size_t i = 0; i < CHANNEL_COUNT; i++) {
    pinMode(channels[i].gpio, OUTPUT);
    channels[i].currentState = channels[i].bootOn;
    applyHardwareOutput(channels[i]);
  }
  LOG_PRINTF("[PIN] Initialized %u channels\\n", (unsigned int)CHANNEL_COUNT);
}

// ---------- EEPROM เก็บค่า Wi-Fi ถาวร + Triple-Reset ----------
struct WiFiStore {
  uint8_t magic;
  uint8_t bootCount;
  char ssid[33];
  char pass[65];
};

const int EEPROM_SIZE = 256;
const uint8_t WIFI_MAGIC = 0x4C;
WiFiStore wifiCfg;
bool bootFlagPendingClear = false;
bool setupPortalActive = false;

${dhtEnabled ? `// ---------- EEPROM เก็บค่า Thermostat (Offset 128) เพื่อทำงานต่อได้แม้เน็ตหลุด/ไฟดับ ----------
struct ThermostatStore {
  uint8_t magic;
  uint8_t enabled;
  uint8_t mode;          // 0=OFF, 1=COOL, 2=HEAT, 3=AUTO
  char fanPinKey[4];
  char heaterPinKey[4];
  float coolOnC;
  float coolOffC;
  float heatOnC;
  float heatOffC;
  uint16_t minSwitchSec;
  float maxTempAlarmC;
  float minTempAlarmC;
  uint8_t failSafeOff;
  uint8_t humHighFanOn;
  uint8_t humOnPct;
  uint8_t humOffPct;
};

const int THERMO_EEPROM_ADDR = 128;
const uint8_t THERMO_MAGIC = 0x54;
ThermostatStore thermoCfg;

uint8_t parseThermoMode(const char* m) {
  if (strcmp(m, "COOL") == 0) return 1;
  if (strcmp(m, "HEAT") == 0) return 2;
  if (strcmp(m, "AUTO") == 0) return 3;
  return 0;
}

const char* thermoModeLabel(uint8_t m) {
  if (m == 1) return "COOL";
  if (m == 2) return "HEAT";
  if (m == 3) return "AUTO";
  return "OFF";
}

void setDefaultThermoConfig() {
  memset(&thermoCfg, 0, sizeof(thermoCfg));
  thermoCfg.magic = THERMO_MAGIC;
  thermoCfg.enabled = ${tCfg.enabled ? 1 : 0};
  thermoCfg.mode = parseThermoMode("${tCfg.mode}");
  strncpy(thermoCfg.fanPinKey, "${tCfg.fanPinKey}", 3);
  strncpy(thermoCfg.heaterPinKey, "${tCfg.heaterPinKey}", 3);
  thermoCfg.coolOnC = ${tCfg.coolOnC.toFixed(1)}f;
  thermoCfg.coolOffC = ${tCfg.coolOffC.toFixed(1)}f;
  thermoCfg.heatOnC = ${tCfg.heatOnC.toFixed(1)}f;
  thermoCfg.heatOffC = ${tCfg.heatOffC.toFixed(1)}f;
  thermoCfg.minSwitchSec = ${Math.round(tCfg.minSwitchSec)};
  thermoCfg.maxTempAlarmC = ${tCfg.maxTempAlarmC.toFixed(1)}f;
  thermoCfg.minTempAlarmC = ${tCfg.minTempAlarmC.toFixed(1)}f;
  thermoCfg.failSafeOff = ${tCfg.failSafeOff ? 1 : 0};
  thermoCfg.humHighFanOn = ${tCfg.humHighFanOn ? 1 : 0};
  thermoCfg.humOnPct = ${Math.round(tCfg.humOnPct)};
  thermoCfg.humOffPct = ${Math.round(tCfg.humOffPct)};
}

void loadThermoStore() {
  EEPROM.get(THERMO_EEPROM_ADDR, thermoCfg);
  if (thermoCfg.magic != THERMO_MAGIC) {
    setDefaultThermoConfig();
    EEPROM.put(THERMO_EEPROM_ADDR, thermoCfg);
    EEPROM.commit();
  }
  LOG_PRINTF("[THERMO] Loaded: enabled=%u mode=%s fan=%s(>=%.1fC) heater=%s(<=%.1fC)\\n",
             thermoCfg.enabled, thermoModeLabel(thermoCfg.mode),
             thermoCfg.fanPinKey, thermoCfg.coolOnC,
             thermoCfg.heaterPinKey, thermoCfg.heatOnC);
}

void saveThermoStore() {
  thermoCfg.magic = THERMO_MAGIC;
  EEPROM.put(THERMO_EEPROM_ADDR, thermoCfg);
  EEPROM.commit();
}

bool isPinManagedByThermostat(const char* key) {
  if (!thermoCfg.enabled || thermoCfg.mode == 0) return false;
  if ((thermoCfg.mode == 1 || thermoCfg.mode == 3) && strcmp(key, thermoCfg.fanPinKey) == 0) return true;
  if ((thermoCfg.mode == 2 || thermoCfg.mode == 3) && strcmp(key, thermoCfg.heaterPinKey) == 0) return true;
  return false;
}
` : ''}

void loadWiFiStore() {
  EEPROM.begin(EEPROM_SIZE);
  EEPROM.get(0, wifiCfg);
  if (wifiCfg.magic != WIFI_MAGIC) {
    memset(&wifiCfg, 0, sizeof(wifiCfg));
    wifiCfg.magic = WIFI_MAGIC;
    wifiCfg.bootCount = 0;
    if (strlen(DEFAULT_WIFI_SSID) > 0 && strcmp(DEFAULT_WIFI_SSID, "YOUR_WIFI_NAME") != 0) {
      strncpy(wifiCfg.ssid, DEFAULT_WIFI_SSID, 32);
      strncpy(wifiCfg.pass, DEFAULT_WIFI_PASSWORD, 64);
    }
    EEPROM.put(0, wifiCfg);
    EEPROM.commit();
  }
}

void saveWiFiStore() {
  wifiCfg.magic = WIFI_MAGIC;
  EEPROM.put(0, wifiCfg);
  EEPROM.commit();
}

String escapeHtml(const String &raw) {
  String out;
  out.reserve(raw.length() + 8);
  for (size_t i = 0; i < raw.length(); i++) {
    char c = raw[i];
    if (c == '&') out += "&amp;";
    else if (c == '<') out += "&lt;";
    else if (c == '>') out += "&gt;";
    else if (c == '"') out += "&quot;";
    else if (c == '\\'') out += "&#39;";
    else out += c;
  }
  return out;
}

String buildSetupApName() {
  char name[32];
  snprintf(name, sizeof(name), "LumiNode-Setup-%04X", (uint16_t)(ESP.getChipId() & 0xFFFF));
  return String(name);
}

void checkLocalSchedules();

DNSServer* dnsServer = nullptr;
ESP8266WebServer* webServer = nullptr;
String setupApName = "";
String portalCsrfToken = "";
String cachedNetButtons = "";
unsigned long portalStartMs = 0;

void sendPortalSecurityHeaders() {
  if (!webServer) return;
  webServer->sendHeader("X-Frame-Options", "DENY");
  webServer->sendHeader("X-Content-Type-Options", "nosniff");
  webServer->sendHeader("Cache-Control", "no-store, no-cache, must-revalidate");
}

void scanNearbyWiFiHtml() {
  WiFi.mode(WIFI_AP_STA);
  int n = WiFi.scanNetworks();
  cachedNetButtons = "";
  for (int i = 0; i < n && i < 12; i++) {
    String safeSsid = escapeHtml(WiFi.SSID(i));
    if (safeSsid.length() == 0) continue;
    cachedNetButtons += "<button type='button' class='net' onclick=\\"pick(this.dataset.s)\\" data-s='" + safeSsid + "'>";
    cachedNetButtons += "<span>" + safeSsid + "</span><span class='rssi'>" + String(WiFi.RSSI(i)) + " dBm</span></button>";
  }
  WiFi.scanDelete();
}

void handlePortalRoot() {
  if (!webServer) return;
  String html;
  html.reserve(2500);
  html = F("<!doctype html><html lang='th'><head><meta charset='utf-8'>"
    "<meta name='viewport' content='width=device-width,initial-scale=1'>"
    "<title>ตั้งค่า Wi-Fi · LumiNode</title>"
    "<style>"
    "body{font-family:system-ui,sans-serif;background:#f8fafc;color:#0f172a;margin:0;padding:16px}"
    ".card{max-width:420px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:20px}"
    "h1{font-size:18px;margin:0 0 4px}p{font-size:13px;color:#475569;margin:0 0 14px}"
    "label{display:block;font-size:12px;font-weight:600;margin:10px 0 4px}"
    "input[type=text],input[type=password]{width:100%;box-sizing:border-box;padding:10px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px}"
    ".btn{width:100%;margin-top:14px;padding:11px;border:0;border-radius:8px;background:#0f172a;color:#fff;font-size:14px;font-weight:600}"
    ".btn2{display:inline-block;margin-top:8px;padding:6px 10px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;color:#334155;font-size:12px;text-decoration:none}"
    ".sub{display:flex;align-items:center;gap:6px;font-size:12px;color:#475569;margin-top:8px}"
    ".list{display:flex;flex-direction:column;gap:6px;margin-top:14px}"
    ".net{display:flex;justify-content:space-between;align-items:center;padding:9px 11px;border:1px solid #e2e8f0;background:#f8fafc;border-radius:8px;font-size:13px;text-align:left}"
    ".rssi{font-size:11px;color:#64748b}"
    "</style></head><body><div class='card'>"
    "<h1>ตั้งค่า Wi-Fi · LumiNode</h1>"
    "<p>เลือก Wi-Fi 2.4 GHz สำหรับบอร์ด ");
  html += escapeHtml(setupApName);
  html += F("</p><form method='POST' action='/save'>"
    "<input type='hidden' name='csrf' value='");
  html += escapeHtml(portalCsrfToken);
  html += F("'>"
    "<label>ชื่อ Wi-Fi (SSID)</label>"
    "<input id='s' name='ssid' type='text' maxlength='32' required placeholder='แตะเลือกด้านล่างหรือพิมพ์เอง' value='");
  html += escapeHtml(String(wifiCfg.ssid));
  html += F("'><label>รหัสผ่าน Wi-Fi</label>"
    "<input id='p' name='pass' type='password' maxlength='64' placeholder='เว้นว่างได้หากไม่มีรหัส'>"
    "<div class='sub'><input type='checkbox' id='sh' onclick=\\"document.getElementById('p').type=this.checked?'text':'password'\\">"
    "<label for='sh' style='margin:0;font-weight:400'>แสดงรหัสผ่าน</label></div>"
    "<button class='btn' type='submit'>บันทึกและเชื่อมต่อ Wi-Fi</button></form>"
    "<div class='list'><div style='display:flex;justify-content:space-between;align-items:center'>"
    "<span style='font-size:12px;font-weight:600;color:#334155'>เครือข่าย 2.4 GHz ที่พบ</span>"
    "<a class='btn2' style='margin-top:0' href='/rescan'>สแกนใหม่</a></div>");
  html += cachedNetButtons.length() > 0 ? cachedNetButtons : "<div style='font-size:12px;color:#64748b'>ไม่พบสัญญาณ Wi-Fi กรุณากดสแกนใหม่</div>";
  html += F("</div></div><script>function pick(s){document.getElementById('s').value=s;document.getElementById('p').focus();}</script></body></html>");
  sendPortalSecurityHeaders();
  webServer->send(200, "text/html; charset=utf-8", html);
}

void handlePortalRescan() {
  scanNearbyWiFiHtml();
  if (!webServer) return;
  sendPortalSecurityHeaders();
  webServer->sendHeader("Location", "/");
  webServer->send(302, "text/plain", "");
}

void handlePortalSave() {
  if (!webServer) return;
  sendPortalSecurityHeaders();
  if (portalCsrfToken.length() == 0 || webServer->arg("csrf") != portalCsrfToken) {
    webServer->send(403, "text/plain; charset=utf-8", "คำขอไม่ถูกต้อง กรุณาโหลดหน้าใหม่");
    return;
  }
  String newSsid = webServer->arg("ssid");
  String newPass = webServer->arg("pass");
  newSsid.trim();
  if (newSsid.length() == 0 || newSsid.length() > 32 || newPass.length() > 64) {
    webServer->send(400, "text/plain; charset=utf-8", "ชื่อ Wi-Fi ไม่ถูกต้อง");
    return;
  }
  memset(wifiCfg.ssid, 0, sizeof(wifiCfg.ssid));
  memset(wifiCfg.pass, 0, sizeof(wifiCfg.pass));
  strncpy(wifiCfg.ssid, newSsid.c_str(), 32);
  strncpy(wifiCfg.pass, newPass.c_str(), 64);
  wifiCfg.bootCount = 0;
  saveWiFiStore();

  LOG_PRINTF("[SETUP] Saved Wi-Fi: %s -> restarting...\\n", wifiCfg.ssid);
  webServer->send(200, "text/html; charset=utf-8",
    "<!doctype html><html lang='th'><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'></head>"
    "<body style='font-family:system-ui,sans-serif;text-align:center;padding:40px 16px'>"
    "<h2>บันทึกเรียบร้อย!</h2><p>บอร์ดกำลังรีสตาร์ตเพื่อเชื่อมต่อ <b>" + escapeHtml(newSsid) + "</b>...</p></body></html>");
  delay(1200);
  ESP.restart();
}

void startWiFiSetupPortal() {
  if (setupPortalActive) return;
  setupPortalActive = true;
  setupApName = buildSetupApName();
  char tokBuf[17];
  snprintf(tokBuf, sizeof(tokBuf), "%08X%08X", (uint32_t)os_random(), (uint32_t)os_random());
  portalCsrfToken = String(tokBuf);

  // สแกน Wi-Fi ล่วงหน้าในโหมด STA เพื่อลดการใช้ RAM และป้องกันการค้างบนมือถือ
  WiFi.disconnect(false);
  WiFi.mode(WIFI_STA);
  delay(100);
  scanNearbyWiFiHtml();

  WiFi.mode(WIFI_AP_STA);
  WiFi.softAP(setupApName.c_str(), SETUP_AP_PASSWORD);
  delay(200);

  IPAddress apIP = WiFi.softAPIP();
  if (!dnsServer) dnsServer = new DNSServer();
  dnsServer->start(53, "*", apIP);

  if (!webServer) webServer = new ESP8266WebServer(80);
  webServer->on("/", HTTP_GET, handlePortalRoot);
  webServer->on("/rescan", HTTP_GET, handlePortalRescan);
  webServer->on("/generate_204", HTTP_GET, handlePortalRoot);
  webServer->on("/hotspot-detect.html", HTTP_GET, handlePortalRoot);
  webServer->on("/save", HTTP_POST, handlePortalSave);
  webServer->onNotFound(handlePortalRoot);
  webServer->begin();

  portalStartMs = millis();

  LOG_PRINTLN("========================================");
  LOG_PRINTLN("[SETUP] Wi-Fi Config Portal READY");
  LOG_PRINT("[SETUP] SSID: "); LOG_PRINTLN(setupApName);
  LOG_PRINT("[SETUP] OPEN: http://"); LOG_PRINTLN(apIP.toString());
  LOG_PRINTLN("========================================");
}

bool connectWiFi(unsigned long timeoutMs = 18000) {
  if (strlen(wifiCfg.ssid) == 0) {
    LOG_PRINTLN("[WIFI] ยังไม่ได้ตั้งค่า Wi-Fi -> เปิดโหมดตั้งค่าผ่านมือถือ");
    return false;
  }

  LOG_PRINTF("[WIFI] Connecting to %s ", wifiCfg.ssid);
  WiFi.mode(WIFI_STA);
  WiFi.begin(wifiCfg.ssid, wifiCfg.pass);
  WiFi.setAutoReconnect(true);
  WiFi.persistent(false);

  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < timeoutMs) {
    delay(500);
    LOG_PRINT(".");
    if (bootFlagPendingClear && millis() > 4000) {
      bootFlagPendingClear = false;
      wifiCfg.bootCount = 0;
      saveWiFiStore();
    }
  }
  LOG_PRINTLN("");

  if (WiFi.status() == WL_CONNECTED) {
    LOG_PRINTF("[WIFI] Connected! IP=%s RSSI=%d dBm\\n",
               WiFi.localIP().toString().c_str(), WiFi.RSSI());
    configTime(7 * 3600, 0, "pool.ntp.org", "time.nist.gov");
    return true;
  }

  LOG_PRINTF("[WIFI] Failed! status=%d\\n", (int)WiFi.status());
  return false;
}

String buildBaseDocsPath() {
  return String("projects/")
    + FIREBASE_PROJECT_ID
    + "/databases/"
    + FIRESTORE_DB_ID
    + "/documents";
}

bool refreshFirebaseIdToken() {
  if (WiFi.status() != WL_CONNECTED) return false;
  if (strlen(FIREBASE_REFRESH_TOKEN) == 0 ||
      strcmp(FIREBASE_REFRESH_TOKEN, "YOUR_FIREBASE_REFRESH_TOKEN") == 0) {
    LOG_PRINTLN("[AUTH] WARNING: ยังไม่ได้ใส่ FIREBASE_REFRESH_TOKEN (กดปุ่มดึง Token ในหน้าเว็บแอป)");
    return false;
  }

  std::unique_ptr<BearSSL::WiFiClientSecure> client(new BearSSL::WiFiClientSecure);
  client->setInsecure();
  client->setBufferSizes(1024, 512);

  HTTPClient https;
  String url = String("https://securetoken.googleapis.com/v1/token?key=") + FIREBASE_API_KEY;
  if (!https.begin(*client, url)) {
    LOG_PRINTLN("[AUTH] HTTP begin failed");
    return false;
  }
  https.addHeader("Content-Type", "application/x-www-form-urlencoded");

  String body = String("grant_type=refresh_token&refresh_token=") + FIREBASE_REFRESH_TOKEN;
  int httpCode = https.POST(body);
  if (httpCode == HTTP_CODE_OK) {
    String resp = https.getString();
    JsonDocument doc;
    DeserializationError err = deserializeJson(doc, resp);
    if (!err) {
      const char* newToken = doc["id_token"] | "";
      int expiresInSec = atoi(doc["expires_in"] | "3600");
      if (strlen(newToken) > 0) {
        idToken = String(newToken);
        // ต่ออายุล่วงหน้า 5 นาทีก่อนหมดอายุ
        unsigned long validMs = (expiresInSec > 300 ? (unsigned long)(expiresInSec - 300) : 60UL) * 1000UL;
        tokenExpiresAtMs = millis() + validMs;
        LOG_PRINTF("[AUTH] Token refreshed OK (expires in %ds)\\n", expiresInSec);
        https.end();
        return true;
      }
    } else {
      LOG_PRINTF("[AUTH] JSON parse error: %s\\n", err.c_str());
    }
  } else {
    LOG_PRINTF("[AUTH] Refresh failed HTTP %d: %s\\n", httpCode, https.getString().c_str());
  }
  https.end();
  return false;
}

bool ensureValidToken() {
  if (idToken.length() == 0 || (long)(millis() - tokenExpiresAtMs) >= 0) {
    return refreshFirebaseIdToken();
  }
  return true;
}

void pollPinStatesFromFirestore() {
  if (WiFi.status() != WL_CONNECTED) return;
  if (isQuotaPaused()) return;
  if (!ensureValidToken()) return;

  std::unique_ptr<BearSSL::WiFiClientSecure> client(new BearSSL::WiFiClientSecure);
  client->setInsecure(); // สำหรับการใช้งานจริงแนะนำให้ใส่ Root CA Certificate
  client->setBufferSizes(2048, 512);

  HTTPClient https;
  String url = String("https://firestore.googleapis.com/v1/")
    + buildBaseDocsPath()
    + "/devices/"
    + DEVICE_ID
    + ":runQuery";

  if (!https.begin(*client, url)) {
    LOG_PRINTLN("[POLL] HTTP begin failed");
    return;
  }
  https.addHeader("Content-Type", "application/json");
  https.addHeader("Authorization", "Bearer " + idToken);

  // ใช้ structuredQuery กรอง ownerId ให้ตรงกับ Firestore Security Rules
  JsonDocument reqDoc;
  JsonObject sq = reqDoc["structuredQuery"].to<JsonObject>();
  sq["from"][0]["collectionId"] = "pins";
  JsonArray selFields = sq["select"]["fields"].to<JsonArray>();
  selFields.add<JsonObject>()["fieldPath"] = "pinKey";
  selFields.add<JsonObject>()["fieldPath"] = "state";
  selFields.add<JsonObject>()["fieldPath"] = "brightness";
  JsonObject ff = sq["where"]["fieldFilter"].to<JsonObject>();
  ff["field"]["fieldPath"] = "ownerId";
  ff["op"] = "EQUAL";
  ff["value"]["stringValue"] = FIREBASE_OWNER_UID;
  sq["limit"] = 20;

  String reqBody;
  serializeJson(reqDoc, reqBody);

  int httpCode = https.POST(reqBody);
  if (httpCode == HTTP_CODE_OK) {
    String payload = https.getString();
    JsonDocument doc;
    DeserializationError err = deserializeJson(doc, payload);
    if (!err) {
      JsonArray rows = doc.as<JsonArray>();
      int matched = 0;
      for (JsonObject row : rows) {
        if (!row["document"].is<JsonObject>()) continue;
        matched++;
        JsonObject fields = row["document"]["fields"];
        const char* pinKey = fields["pinKey"]["stringValue"] | "";
        bool state = fields["state"]["booleanValue"] | false;
        int brightness = 100;
        if (fields["brightness"]["integerValue"].is<const char*>()) {
          brightness = atoi(fields["brightness"]["integerValue"].as<const char*>());
        } else if (fields["brightness"]["doubleValue"].is<double>()) {
          brightness = (int)fields["brightness"]["doubleValue"].as<double>();
        }

        for (size_t i = 0; i < CHANNEL_COUNT; i++) {
          if (strcmp(channels[i].key, pinKey) == 0) {
${dhtEnabled ? `            if (isPinManagedByThermostat(pinKey)) continue; // ให้ระบบควบคุมอุณหภูมิเป็นใหญ่\n` : ''}            if (channels[i].currentState != state || channels[i].brightness != brightness) {
              channels[i].currentState = state;
              channels[i].brightness = constrain(brightness, 0, 100);
              applyHardwareOutput(channels[i]);
              LOG_PRINTF("[PIN] %s -> %s (%u%%)\\n",
                         channels[i].key,
                         channels[i].currentState ? "ON" : "OFF",
                         channels[i].brightness);
            }
          }
        }
      }
      resetQuotaBackoff();
      LOG_PRINTF("[POLL] HTTP 200 OK (%d pins)\\n", matched);
    } else {
      LOG_PRINTF("[POLL] JSON parse error: %s\\n", err.c_str());
    }
  } else if (httpCode == 429) {
    triggerQuotaBackoff("POLL");
  } else if (httpCode == 401 || httpCode == 403) {
    LOG_PRINTF("[POLL] HTTP %d -> กำลังขอ Token ใหม่ (%s)\\n", httpCode, https.getString().c_str());
    idToken = "";
    refreshFirebaseIdToken();
  } else if (httpCode > 0) {
    LOG_PRINTF("[POLL] HTTP %d: %s\\n", httpCode, https.getString().c_str());
  } else {
    LOG_PRINTF("[POLL] Request error: %s\\n", https.errorToString(httpCode).c_str());
  }
  https.end();
}

void sendDeviceHeartbeat() {
  if (WiFi.status() != WL_CONNECTED) return;
  if (isQuotaPaused()) return;
  if (!ensureValidToken()) return;

  int adcVal = analogRead(A0);
  int rssi = WiFi.RSSI();
  String ip = WiFi.localIP().toString();

  std::unique_ptr<BearSSL::WiFiClientSecure> client(new BearSSL::WiFiClientSecure);
  client->setInsecure();
  client->setBufferSizes(1024, 512);

  HTTPClient https;
  String url = String("https://firestore.googleapis.com/v1/")
    + buildBaseDocsPath()
    + ":commit";

  if (!https.begin(*client, url)) return;
  https.addHeader("Content-Type", "application/json");
  https.addHeader("Authorization", "Bearer " + idToken);

  // ใช้ :commit + REQUEST_TIME เพื่ออัปเดต updatedAt และ lastSeenAt ตาม Firestore Rules
  JsonDocument body;
  JsonObject writeObj = body["writes"][0].to<JsonObject>();
  writeObj["update"]["name"] = buildBaseDocsPath() + "/devices/" + DEVICE_ID;
  writeObj["update"]["fields"]["ipAddress"]["stringValue"] = ip;
  writeObj["update"]["fields"]["wifiRssi"]["integerValue"] = String(rssi);
  writeObj["update"]["fields"]["adcValue"]["integerValue"] = String(adcVal);
  writeObj["update"]["fields"]["isOnline"]["booleanValue"] = true;

  JsonArray mask = writeObj["updateMask"]["fieldPaths"].to<JsonArray>();
  mask.add("ipAddress");
  mask.add("wifiRssi");
  mask.add("adcValue");
  mask.add("isOnline");
${dhtEnabled ? `  bool sendDht = hasValidDht && (millis() - lastDhtOkMs < 120000UL);
  if (sendDht) {
    double tRounded = round(lastTempC * 10.0) / 10.0;
    double hRounded = round(lastHumPct * 10.0) / 10.0;
    writeObj["update"]["fields"]["temperatureC"]["doubleValue"] = tRounded;
    writeObj["update"]["fields"]["humidityPct"]["doubleValue"] = hRounded;
    mask.add("temperatureC");
    mask.add("humidityPct");
  }
` : ''}
  JsonArray transforms = writeObj["updateTransforms"].to<JsonArray>();
  JsonObject t1 = transforms.add<JsonObject>();
  t1["fieldPath"] = "updatedAt";
  t1["setToServerValue"] = "REQUEST_TIME";
  JsonObject t2 = transforms.add<JsonObject>();
  t2["fieldPath"] = "lastSeenAt";
  t2["setToServerValue"] = "REQUEST_TIME";

  String jsonOut;
  serializeJson(body, jsonOut);
  int httpCode = https.POST(jsonOut);
  if (httpCode == 429) {
    triggerQuotaBackoff("HEARTBEAT");
  } else if (httpCode == HTTP_CODE_OK) {
    resetQuotaBackoff();
  }
${dhtEnabled ? `  if (sendDht) {
    LOG_PRINTF("[HEARTBEAT] HTTP %d | A0=%d | T=%.1fC | H=%.1f%% | RSSI=%d dBm\\n", httpCode, adcVal, lastTempC, lastHumPct, rssi);
  } else {
    LOG_PRINTF("[HEARTBEAT] HTTP %d | A0=%d | DHT22=N/A (pin ${selectedDhtKey}/GPIO${dhtGpio}) | RSSI=%d dBm\\n", httpCode, adcVal, rssi);
  }` : `  LOG_PRINTF("[HEARTBEAT] HTTP %d | A0=%d | RSSI=%d dBm\\n", httpCode, adcVal, rssi);`}
  https.end();
}

${dhtEnabled ? `void pollDht22Sensor() {
  unsigned long now = millis();
  if (now - lastDhtReadMs < 4000UL) return;
  lastDhtReadMs = now;
  float t = dht.readTemperature();
  float h = dht.readHumidity();
  if (!isnan(t) && !isnan(h) && t >= -40.0f && t <= 80.0f && h >= 0.0f && h <= 100.0f) {
    lastTempC = t;
    lastHumPct = h;
    hasValidDht = true;
    lastDhtOkMs = now;
    LOG_PRINTF("[DHT22] OK ${selectedDhtKey}(GPIO%d) T=%.1fC H=%.1f%%\\n", DHTPIN, t, h);
  } else {
    LOG_PRINTF("[DHT22] Read NaN on ${selectedDhtKey}(GPIO%d) - check +/out/- wiring\\n", DHTPIN);
  }
}

float readFsNumber(JsonObject field) {
  if (field["doubleValue"].is<double>()) return (float)field["doubleValue"].as<double>();
  if (field["integerValue"].is<const char*>()) return (float)atof(field["integerValue"].as<const char*>());
  if (field["integerValue"].is<int>()) return (float)field["integerValue"].as<int>();
  return 0.0f;
}

void syncPinStateToFirestore(const char* pinKey, bool state) {
  if (WiFi.status() != WL_CONNECTED) return;
  if (!ensureValidToken()) return;

  std::unique_ptr<BearSSL::WiFiClientSecure> client(new BearSSL::WiFiClientSecure);
  client->setInsecure();
  client->setBufferSizes(1024, 512);

  HTTPClient https;
  String url = String("https://firestore.googleapis.com/v1/")
    + buildBaseDocsPath()
    + ":commit";
  if (!https.begin(*client, url)) return;
  https.addHeader("Content-Type", "application/json");
  https.addHeader("Authorization", "Bearer " + idToken);

  JsonDocument body;
  JsonObject w = body["writes"][0].to<JsonObject>();
  w["update"]["name"] = buildBaseDocsPath() + "/devices/" + DEVICE_ID + "/pins/" + pinKey;
  w["update"]["fields"]["state"]["booleanValue"] = state;
  w["updateMask"]["fieldPaths"].add("state");
  JsonObject tr = w["updateTransforms"].add<JsonObject>();
  tr["fieldPath"] = "updatedAt";
  tr["setToServerValue"] = "REQUEST_TIME";

  String jsonOut;
  serializeJson(body, jsonOut);
  int httpCode = https.POST(jsonOut);
  LOG_PRINTF("[THERMO-SYNC] %s -> %s (HTTP %d)\\n", pinKey, state ? "ON" : "OFF", httpCode);
  https.end();
}

void setThermoPinState(const char* pinKey, bool targetState, unsigned long &lastSwitchMs, const char* reason) {
  for (size_t i = 0; i < CHANNEL_COUNT; i++) {
    if (strcmp(channels[i].key, pinKey) != 0) continue;
    if (channels[i].currentState == targetState) return;
    unsigned long minMs = (unsigned long)thermoCfg.minSwitchSec * 1000UL;
    if (lastSwitchMs != 0 && millis() - lastSwitchMs < minMs) return;

    channels[i].currentState = targetState;
    lastSwitchMs = millis();
    applyHardwareOutput(channels[i]);
    LOG_PRINTF("[THERMO] %s -> %s (%s)\\n", pinKey, targetState ? "ON" : "OFF", reason);
    syncPinStateToFirestore(pinKey, targetState);
    return;
  }
}

bool getChannelState(const char* pinKey) {
  for (size_t i = 0; i < CHANNEL_COUNT; i++) {
    if (strcmp(channels[i].key, pinKey) == 0) return channels[i].currentState;
  }
  return false;
}

void evaluateThermostat() {
  if (!thermoCfg.enabled || thermoCfg.mode == 0) return;

  bool sensorFresh = hasValidDht && (millis() - lastDhtOkMs <= 60000UL);
  if (!sensorFresh) {
    if (thermoCfg.failSafeOff) {
      if (thermoCfg.mode == 1 || thermoCfg.mode == 3) {
        setThermoPinState(thermoCfg.fanPinKey, false, lastFanSwitchMs, "FAIL-SAFE: DHT22 offline");
      }
      if (thermoCfg.mode == 2 || thermoCfg.mode == 3) {
        setThermoPinState(thermoCfg.heaterPinKey, false, lastHeaterSwitchMs, "FAIL-SAFE: DHT22 offline");
      }
    }
    return;
  }

  static unsigned long lastAlarmLogMs = 0;
  if (millis() - lastAlarmLogMs > 30000UL) {
    if (lastTempC >= thermoCfg.maxTempAlarmC) {
      lastAlarmLogMs = millis();
      LOG_PRINTF("[ALARM] HIGH TEMP %.1fC >= %.1fC!\\n", lastTempC, thermoCfg.maxTempAlarmC);
    } else if (lastTempC <= thermoCfg.minTempAlarmC) {
      lastAlarmLogMs = millis();
      LOG_PRINTF("[ALARM] LOW TEMP %.1fC <= %.1fC!\\n", lastTempC, thermoCfg.minTempAlarmC);
    }
  }

  bool fanIsOn = getChannelState(thermoCfg.fanPinKey);
  bool heaterIsOn = getChannelState(thermoCfg.heaterPinKey);
  bool wantFan = fanIsOn;
  bool wantHeater = heaterIsOn;

  bool coolEnabled = (thermoCfg.mode == 1 || thermoCfg.mode == 3);
  bool heatEnabled = (thermoCfg.mode == 2 || thermoCfg.mode == 3);

  if (coolEnabled) {
    bool tempHigh = lastTempC >= thermoCfg.coolOnC;
    bool tempSafe = lastTempC <= thermoCfg.coolOffC;
    bool humHigh = thermoCfg.humHighFanOn && (lastHumPct >= (float)thermoCfg.humOnPct);
    bool humSafe = !thermoCfg.humHighFanOn || (lastHumPct <= (float)thermoCfg.humOffPct);

    if (tempHigh || humHigh) {
      wantFan = true;
    } else if (tempSafe && humSafe) {
      wantFan = false;
    }
  }

  if (heatEnabled) {
    if (lastTempC <= thermoCfg.heatOnC) {
      wantHeater = true;
    } else if (lastTempC >= thermoCfg.heatOffC) {
      wantHeater = false;
    }
  }

  // Mutual Exclusion Interlock: ห้ามเปิดพัดลมกับฮีตเตอร์พร้อมกันในโหมด AUTO
  if (coolEnabled && heatEnabled && wantFan && wantHeater) {
    wantHeater = false;
  }

  if (coolEnabled) {
    setThermoPinState(thermoCfg.fanPinKey, wantFan, lastFanSwitchMs, wantFan ? "COOL/HUM HIGH" : "COOL OK");
  }
  if (heatEnabled) {
    setThermoPinState(thermoCfg.heaterPinKey, wantHeater, lastHeaterSwitchMs, wantHeater ? "HEAT LOW" : "HEAT OK");
  }
}

void pollThermostatConfigFromFirestore() {
  if (WiFi.status() != WL_CONNECTED) return;
  if (isQuotaPaused()) return;
  if (!ensureValidToken()) return;

  std::unique_ptr<BearSSL::WiFiClientSecure> client(new BearSSL::WiFiClientSecure);
  client->setInsecure();
  client->setBufferSizes(2048, 512);

  HTTPClient https;
  String url = String("https://firestore.googleapis.com/v1/")
    + buildBaseDocsPath()
    + "/devices/"
    + DEVICE_ID
    + "?mask.fieldPaths=thermostat";

  if (!https.begin(*client, url)) return;
  https.addHeader("Authorization", "Bearer " + idToken);

  int httpCode = https.GET();
  if (httpCode == 429) {
    triggerQuotaBackoff("THERMO");
  } else if (httpCode == HTTP_CODE_OK) {
    resetQuotaBackoff();
    String payload = https.getString();
    JsonDocument doc;
    if (!deserializeJson(doc, payload)) {
      JsonObject tf = doc["fields"]["thermostat"]["mapValue"]["fields"];
      if (!tf.isNull()) {
        ThermostatStore nextCfg = thermoCfg;
        nextCfg.enabled = (tf["enabled"]["booleanValue"] | false) ? 1 : 0;
        nextCfg.mode = parseThermoMode(tf["mode"]["stringValue"] | "OFF");
        strncpy(nextCfg.fanPinKey, tf["fanPinKey"]["stringValue"] | "D8", 3);
        nextCfg.fanPinKey[3] = '\\0';
        strncpy(nextCfg.heaterPinKey, tf["heaterPinKey"]["stringValue"] | "D7", 3);
        nextCfg.heaterPinKey[3] = '\\0';
        nextCfg.coolOnC = readFsNumber(tf["coolOnC"]);
        nextCfg.coolOffC = readFsNumber(tf["coolOffC"]);
        nextCfg.heatOnC = readFsNumber(tf["heatOnC"]);
        nextCfg.heatOffC = readFsNumber(tf["heatOffC"]);
        nextCfg.minSwitchSec = (uint16_t)constrain((int)readFsNumber(tf["minSwitchSec"]), 0, 300);
        nextCfg.maxTempAlarmC = readFsNumber(tf["maxTempAlarmC"]);
        nextCfg.minTempAlarmC = readFsNumber(tf["minTempAlarmC"]);
        nextCfg.failSafeOff = (tf["failSafeOff"]["booleanValue"] | true) ? 1 : 0;
        nextCfg.humHighFanOn = (tf["humHighFanOn"]["booleanValue"] | false) ? 1 : 0;
        nextCfg.humOnPct = (uint8_t)constrain((int)readFsNumber(tf["humOnPct"]), 10, 100);
        nextCfg.humOffPct = (uint8_t)constrain((int)readFsNumber(tf["humOffPct"]), 0, 100);

        if (memcmp(&nextCfg, &thermoCfg, sizeof(ThermostatStore)) != 0) {
          thermoCfg = nextCfg;
          saveThermoStore();
          LOG_PRINTF("[THERMO] Synced from Cloud: enabled=%u mode=%s fan=%s(%.1f/%.1f) heat=%s(%.1f/%.1f)\\n",
                     thermoCfg.enabled, thermoModeLabel(thermoCfg.mode),
                     thermoCfg.fanPinKey, thermoCfg.coolOnC, thermoCfg.coolOffC,
                     thermoCfg.heaterPinKey, thermoCfg.heatOnC, thermoCfg.heatOffC);
        }
      }
    }
  }
  https.end();
}
` : ''}

void checkLocalSchedules() {
  if (SCHEDULE_COUNT == 0) return;
  time_t now = time(nullptr);
  if (now < 1700000000) return; // รอเวลา NTP ซิงค์

  struct tm *t = localtime(&now);
  for (size_t i = 0; i < SCHEDULE_COUNT; i++) {
    LocalSchedule &sc = schedules[i];
    bool dayMatch = (sc.daysMask & (1 << t->tm_wday)) != 0;
    if (dayMatch && t->tm_hour == sc.hour && t->tm_min == sc.minute && sc.lastRunDay != t->tm_yday) {
      sc.lastRunDay = t->tm_yday;
      LOG_PRINTF("[SCHEDULE] Running %02d:%02d pin=%s action=%s\\n",
                 sc.hour, sc.minute, sc.pinKey, sc.action);
      for (size_t c = 0; c < CHANNEL_COUNT; c++) {
        if (strcmp(sc.pinKey, "ALL") == 0 || strcmp(channels[c].key, sc.pinKey) == 0) {
          if (strcmp(sc.action, "OFF") == 0) {
            channels[c].currentState = false;
          } else {
            channels[c].currentState = true;
            if (strcmp(sc.action, "PWM") == 0) {
              channels[c].brightness = sc.brightness;
            }
          }
          applyHardwareOutput(channels[c]);
        }
      }
    }
  }
}

void setup() {
#if USE_SERIAL_LOG
  Serial.begin(115200);
  delay(200);
  Serial.println("\\n[LumiNode] Booting ESP8266...");
#else
  // ปิดการใช้งาน Serial เพราะมีการเปิดใช้ขา RX (GPIO3) หรือ TX (GPIO1)
#endif
  initAllPins();
  loadWiFiStore();
${dhtEnabled ? `  dht.begin();\n  loadThermoStore();\n  LOG_PRINTLN("[DHT22] Started on ${selectedDhtKey} (GPIO${dhtGpio})");\n` : ''}

  // Triple-Reset Detector: กดปุ่ม RST 3 ครั้งติดกันเพื่อบังคับเข้าหน้าตั้งค่า Wi-Fi
  wifiCfg.bootCount++;
  if (wifiCfg.bootCount >= 3) {
    LOG_PRINTLN("[SETUP] Triple reset detected -> Opening Wi-Fi Setup Portal");
    wifiCfg.bootCount = 0;
    saveWiFiStore();
    startWiFiSetupPortal();
    return;
  }
  saveWiFiStore();
  bootFlagPendingClear = true;

  if (!connectWiFi(18000)) {
    // เมื่อย้ายไปที่อื่นและหา Wi-Fi เดิมไม่เจอ จะเปิดหน้าตั้งค่า Wi-Fi ให้อัตโนมัติ
    wifiCfg.bootCount = 0;
    saveWiFiStore();
    startWiFiSetupPortal();
    return;
  }

  refreshFirebaseIdToken();
}

void loop() {
  if (bootFlagPendingClear && millis() > 4000) {
    bootFlagPendingClear = false;
    wifiCfg.bootCount = 0;
    saveWiFiStore();
  }

  if (setupPortalActive) {
    if (dnsServer) dnsServer->processNextRequest();
    if (webServer) webServer->handleClient();
    checkLocalSchedules();
${dhtEnabled ? `    pollDht22Sensor();\n    evaluateThermostat();\n` : ''}    // หากมี Wi-Fi เดิมบันทึกไว้และไม่มีมือถือเกาะอยู่ ให้ลองต่อใหม่อีกครั้งทุก 3 นาที
    if (strlen(wifiCfg.ssid) > 0 &&
        WiFi.softAPgetStationNum() == 0 &&
        millis() - portalStartMs >= 180000UL) {
      LOG_PRINTLN("[SETUP] Retrying saved Wi-Fi...");
      ESP.restart();
    }
    yield();
    return;
  }

  if (WiFi.status() != WL_CONNECTED) {
    static unsigned long lastRetryMs = 0;
    static uint8_t retryCount = 0;
    if (millis() - lastRetryMs >= 10000) {
      lastRetryMs = millis();
      retryCount++;
      LOG_PRINTF("[WIFI] Reconnecting (%u/6)...\\n", retryCount);
      if (connectWiFi(10000)) {
        retryCount = 0;
      } else if (retryCount >= 6) {
        retryCount = 0;
        startWiFiSetupPortal();
        return;
      }
    }
    checkLocalSchedules();
${dhtEnabled ? `    pollDht22Sensor();\n    evaluateThermostat();\n` : ''}    yield();
    return;
  }

  unsigned long now = millis();
${dhtEnabled ? `  pollDht22Sensor();\n  evaluateThermostat();\n  if (now - lastThermoSyncMs >= THERMO_SYNC_INTERVAL_MS) {\n    lastThermoSyncMs = now;\n    pollThermostatConfigFromFirestore();\n  }\n` : ''}  if (now - lastPollMs >= POLL_INTERVAL_MS) {
    lastPollMs = now;
    pollPinStatesFromFirestore();
  }

  if (now - lastHeartbeatMs >= HEARTBEAT_INTERVAL_MS) {
    lastHeartbeatMs = now;
    sendDeviceHeartbeat();
  }

  checkLocalSchedules();
  yield();
}
`;
}

export const GITHUB_WORKFLOW_YAML = `name: Deploy LumiNode to GitHub Pages

on:
  push:
    branches: ["main"]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: "pages"
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: 22

      - name: Setup Bun
        uses: oven-sh/setup-bun@v2

      - name: Install dependencies
        run: |
          if [ -f bun.lock ] || [ -f bun.lockb ]; then
            bun install --frozen-lockfile || bun install
          elif [ -f package-lock.json ]; then
            npm ci
          else
            npm install --legacy-peer-deps
          fi

      - name: Resolve GitHub Pages base path
        id: basepath
        run: |
          OWNER_LOWER="$(echo "\${{ github.repository_owner }}" | tr '[:upper:]' '[:lower:]')"
          REPO_LOWER="$(echo "\${{ github.event.repository.name }}" | tr '[:upper:]' '[:lower:]')"
          if [ "\${REPO_LOWER}" = "\${OWNER_LOWER}.github.io" ]; then
            echo "value=/" >> "$GITHUB_OUTPUT"
          else
            echo "value=/\${{ github.event.repository.name }}/" >> "$GITHUB_OUTPUT"
          fi

      - name: Build Vite SPA
        env:
          VITE_BASE_PATH: \${{ steps.basepath.outputs.value }}
        run: |
          bun run build
          cp dist/index.html dist/404.html

      - name: Setup Pages
        uses: actions/configure-pages@v5
        with:
          enablement: true

      - name: Upload Pages artifact
        uses: actions/upload-pages-artifact@v3
        with:
          path: ./dist

  deploy:
    environment:
      name: github-pages
      url: \${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    needs: build
    steps:
      - name: Deploy to GitHub Pages
        id: deployment
        uses: actions/deploy-pages@v4
`;

export const GIT_COMMANDS_SNIPPET = `# 1. สร้าง Repository บน GitHub แล้วรันคำสั่งนี้ในโฟลเดอร์โปรเจกต์
git init
git add .
git commit -m "Initial commit: LumiNode ESP8266 Smart Light Control"
git branch -M main
git remote add origin https://github.com/<USERNAME>/<REPO_NAME>.git
git push -u origin main

# 2. เข้า GitHub Repository -> Settings -> Pages
#    เปลี่ยน Source เป็น "GitHub Actions"
# 3. เข้า Firebase Console -> Authentication -> Settings -> Authorized domains
#    เพิ่มโดเมน: <USERNAME>.github.io
`;

export const APK_WORKFLOW_YAML = `name: Build Android APK (TWA)

on:
  workflow_dispatch:
    inputs:
      manifest_url:
        description: "Full HTTPS URL to manifest.webmanifest (e.g. https://<user>.github.io/<repo>/manifest.webmanifest)"
        required: true
        type: string
      package_id:
        description: "Android package ID (lowercase, dot-separated)"
        required: false
        default: "app.luminode.esp8266"
        type: string

permissions:
  contents: read

jobs:
  build-apk:
    runs-on: ubuntu-latest
    steps:
      - name: Setup Java 17
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: "17"

      - name: Setup Node.js 22
        uses: actions/setup-node@v4
        with:
          node-version: "22"

      - name: Setup Android SDK
        uses: android-actions/setup-android@v3

      - name: Install Android Build Tools & Platform
        run: |
          yes | sdkmanager --licenses > /dev/null 2>&1 || true
          sdkmanager "platforms;android-34" "build-tools;34.0.0"

      - name: Install & configure Bubblewrap CLI
        run: |
          npm install -g @bubblewrap/cli
          mkdir -p "$HOME/.bubblewrap"
          node -e '
            const fs = require("fs");
            const path = require("path");
            const cfg = {
              jdkPath: process.env.JAVA_HOME,
              androidSdkPath: process.env.ANDROID_SDK_ROOT || process.env.ANDROID_HOME
            };
            fs.writeFileSync(path.join(process.env.HOME, ".bubblewrap", "config.json"), JSON.stringify(cfg, null, 2));
            console.log("Bubblewrap config:", cfg);
          '

      - name: Generate signing keystore
        env:
          ANDROID_KEYSTORE_PASSWORD: \${{ secrets.ANDROID_KEYSTORE_PASSWORD }}
        run: |
          KS_PASS="\${ANDROID_KEYSTORE_PASSWORD:-\$(openssl rand -base64 24 | tr -d '=+/\n' | cut -c1-20)}"
          echo "::add-mask::\$KS_PASS"
          echo "KS_PASS=\$KS_PASS" >> "\$GITHUB_ENV"
          keytool -genkeypair -noprompt \\
            -keystore android.keystore \\
            -alias luminode \\
            -keyalg RSA -keysize 2048 -validity 10000 \\
            -storepass "\$KS_PASS" -keypass "\$KS_PASS" \\
            -dname "CN=LumiNode, OU=IoT, O=LumiNode, L=Bangkok, S=BKK, C=TH"
          echo "SHA256 Fingerprint (for Digital Asset Links):"
          keytool -list -v -keystore android.keystore -alias luminode -storepass "\$KS_PASS" | grep "SHA256:"

      - name: Initialize & build TWA APK from Web App Manifest
        env:
          MANIFEST_URL: \${{ inputs.manifest_url }}
          PACKAGE_ID: \${{ inputs.package_id }}
        run: |
          mkdir -p twa
          node -e '
            const fs = require("fs");
            const manifestUrl = process.env.MANIFEST_URL.trim();
            const parsed = new URL(manifestUrl);
            const basePath = parsed.pathname.replace(/manifest\\.webmanifest$/, "");
            const originBase = parsed.origin + (basePath.endsWith("/") ? basePath : basePath + "/");
            const twaManifest = {
              packageId: process.env.PACKAGE_ID.trim() || "app.luminode.esp8266",
              host: parsed.host,
              name: "LumiNode ESP8266",
              launcherName: "LumiNode",
              display: "standalone",
              themeColor: "#0F172A",
              navigationColor: "#0F172A",
              backgroundColor: "#141C2F",
              enableNotifications: false,
              startUrl: basePath || "/",
              iconUrl: originBase + "pwa-512x512.png",
              maskableIconUrl: originBase + "pwa-maskable-512x512.png",
              splashScreenFadeOutDuration: 300,
              signingKey: {
                path: "../android.keystore",
                alias: "luminode"
              },
              appVersionName: "1.0.0",
              appVersionCode: 1,
              shortcuts: [],
              generatorApp: "bubblewrap-cli",
              webManifestUrl: manifestUrl,
              fallbackType: "customtabs",
              enableSiteSettingsShortcut: true,
              isChromeOSOnly: false,
              isMetaQuest: false,
              orientation: "portrait-primary"
            };
            fs.writeFileSync("twa/twa-manifest.json", JSON.stringify(twaManifest, null, 2));
            console.log("Generated twa-manifest.json:", twaManifest);
          '
          cd twa
          bubblewrap update --skipVersionUpgrade --noPrompt || (yes | bubblewrap update --skipVersionUpgrade) || true
          BUBBLEWRAP_KEYSTORE_PASSWORD="\$KS_PASS" \\
          BUBBLEWRAP_KEY_PASSWORD="\$KS_PASS" \\
          bubblewrap build --skipPwaValidation

      - name: Upload signed APK artifact
        uses: actions/upload-artifact@v4
        with:
          name: luminode-android-apk
          path: twa/app-release-signed.apk
`;


