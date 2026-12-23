# Security Specification — LumiNode ESP8266 Smart Light Control

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every `/users/{userId}` document can only be read/written by `request.auth.uid == userId` with verified email (`request.auth.token.email_verified == true`).
2. **Master Gate Relationship**: Every subcollection document (`pins`, `schedules`, `scenes`, `logs`) under `/devices/{deviceId}` MUST belong to an existing parent device whose `ownerId == request.auth.uid`.
3. **Immutable Ownership & Timestamps**: `ownerId`, `deviceId`, and `createdAt` can never be changed after creation. `createdAt == request.time` on create and `updatedAt == request.time` on update.
4. **Strict Key Allowlists**: Every `create` checks both `hasAll` and `hasOnly` to reject shadow fields. Every `update` wraps logic inside `isValid[Entity](incoming())` and uses named Action branches with `affectedKeys().hasOnly(...)`.
5. **Immutable Audit Logs**: `/devices/{deviceId}/logs/{logId}` cannot be updated by clients (`allow update: if false;`), preserving audit integrity.
6. **Hardware Boundaries**: `gpio` is bounded `0..17`, `brightness` is bounded `0..100`, `wattage` is bounded `0..5000`, `hour` `0..23`, `minute` `0..59`, `days` list max 7 items, `targetStates` map allows only valid ESP8266 pin keys.

## 2. The "Dirty Dozen" Attack Payloads
1. **Shadow Field Injection on Device Create**: `{ ownerId: "u1", ..., isAdmin: true }` -> DENIED
2. **Owner Spoofing on Device Create**: User `"u1"` attempts to create device with `ownerId: "victim"` -> DENIED
3. **Unverified Email Token**: Authenticated user with `email_verified: false` tries to write pin state -> DENIED
4. **Path ID Poisoning**: Creating `/devices/{150-char-invalid-id}` -> DENIED
5. **Orphaned Pin Creation**: Creating `/devices/nonexistent/pins/D1` -> DENIED
6. **Cross-Tenant Pin Read**: User `"u2"` attempts to read `/devices/dev1/pins/D1` owned by `"u1"` -> DENIED
7. **Blanket List Query**: User `"u2"` calls `list` on `/devices` without `where('ownerId', '==', 'u2')` -> DENIED
8. **Update-Gap Value Poisoning**: Updating `brightness` on pin to `9999` or `"bright"` -> DENIED
9. **Immutable Field Tampering**: Updating `deviceId` or `createdAt` on a schedule -> DENIED
10. **Client-Spoofed Timestamp**: Creating a log with `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()` -> DENIED
11. **Log Tampering**: Attempting to `update` an existing `/devices/dev1/logs/log1` entry -> DENIED
12. **PII Leak**: User `"u2"` attempting to `get` `/users/u1` containing email -> DENIED
