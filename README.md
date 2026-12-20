# Timesheet Mobile App

A single-screen React Native + Expo + strict TypeScript timesheet app built for a timed technical assessment. Users can log shifts with native date/time pickers, view live calculated shift durations, edit or delete entries with confirmation, and review weekly totals grouped Monday–Sunday—persisted locally on-device with `AsyncStorage` and zero external state, navigation, or UI libraries.

## Screenshots

| Log Shift & Inline Validation | Live Total & Weekly List | Edit / Delete Confirmation |
| --- | --- | --- |
| `<!-- TODO: add screenshot -->` | `<!-- TODO: add screenshot -->` | `<!-- TODO: add screenshot -->` |

---

## Tech Stack

- **Framework:** Expo (`~58.1.4`), React (`19.3.0`), React Native (`0.88.2`)
- **Language:** TypeScript (`~6.0.3`, `"strict": true` in `tsconfig.json`)
- **Storage:** `@react-native-async-storage/async-storage` (`2.2.0`)
- **Date & Time Pickers:** `@react-native-community/datetimepicker` (`9.2.1`)
- **Testing:** Jest (`~30.5.2`) + `jest-expo` (`~58.0.17`) + `test-renderer` (`1.3.0`)

---

## How to Run

### Prerequisites
- Node.js (tested on `v24.14.1`) and npm
- [Expo Go](https://expo.dev/go) on iOS or Android (for quick preview on a physical phone)
- **Optional for native builds:** Xcode (iOS Simulator) or Android Studio / Android SDK + JDK 17 (Android Emulator or APK build)

### 1. Run in Expo Go (Recommended for Review)

```bash
npm install
npx expo start
```

- **Physical Phone:** Scan the terminal QR code with the iOS Camera app or the Android Expo Go app (phone and machine must be on the same network; use `npx expo start --tunnel` if restricted by a firewall).
- **iOS Simulator (macOS + Xcode):** Run `npm run ios` (executes `expo run:ios`).
- **Android Emulator (Android Studio + AVD):** Run `npm run android` (executes `expo run:android`).
- *Note:* Native pickers target iOS and Android via `@react-native-community/datetimepicker` rather than web.

### 2. Run Type Checks & Unit/Component Tests

```bash
npx tsc --noEmit
npm test
```

### 3. Build a Standalone Android APK (Local)

If you want to sideload and test directly on an Android phone without Expo Go:

```bash
npx expo prebuild --platform android --no-install
cd android
ANDROID_HOME="$HOME/Library/Android/sdk" \
JAVA_HOME="/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home" \
./gradlew assembleRelease \
  -Porg.gradle.java.installations.paths="/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home" \
  -PreactNativeArchitectures=arm64-v8a
```

- Requires **JDK 17** (React Native's Gradle plugin sets `jvmToolchain(17)`).
- Output APK: `android/app/build/outputs/apk/release/app-release.apk` (signed with the default Android debug keystore in `android/app/debug.keystore` for direct sideloading, with `com.netfix.timesheet` configured in `app.json`).

---

## Features Implemented

### Core Requirements
- **5-Field Shift Form (`src/components/TimesheetForm.tsx`):**
  - **Date:** Pressable native date picker defaulting to today's local date (`YYYY-MM-DD`).
  - **Start time & End time:** Pressable native 24-hour time pickers starting empty (`""`) so required-field validation is immediately testable.
  - **Unpaid break (minutes):** Numeric keypad `TextInput` defaulting to `"0"`.
  - **Note (optional):** Multiline `TextInput` (`maxHeight: 160`) with a live `0/200` character counter.
- **Live Total Hours Card:** Continuously recomputes `(end - start) - break` in integer minutes using `validateTimesheet` and `calculateTotalMinutes`. Displays `--` until inputs are valid, then shows `Xh YYm` and `X.XX hrs`.
- **Inline Validation (`src/lib/validation.ts`):** Human-friendly error messages appear below each field in red only after a field is touched (on blur, picker dismiss/select, or note `> 200` chars) or after the first submit attempt.
- **Weekly Grouped Entry List (`src/components/EntryList.tsx`):**
  - Groups entries newest-first by Monday–Sunday week (`"Week of 15 Dec – 21 Dec"`), showing each week's combined `Xh YYm` and decimal total.
  - Each card shows formatted date (`"Mon, 15 Dec 2025"`), `HH:mm – HH:mm` range, break minutes, worked duration + decimal hours, optional note (clamped to 2 lines), and `"Submitted"` badge.
  - Includes loading (`ActivityIndicator`) and friendly empty states.
- **On-Device Persistence (`src/storage/timesheetStorage.ts`):**
  - Reads/writes JSON under AsyncStorage key `"timesheet.entries.v1"`.
  - Missing data returns `[]`; corrupted JSON or invalid top-level shapes log `console.warn` and fall back to `[]` without crashing; individual malformed records are filtered out while valid entries are salvaged.

### Optional Scope
- **Implemented:**
  - **Delete entry:** `"Delete"` row button opens a native `Alert.alert` confirmation dialog before removing the entry and persisting the update.
  - **Edit entry:** `"Edit"` row button loads the entry into `TimesheetForm` (title changes to `"Edit Shift"`, primary button becomes `"Save changes"` alongside `"Cancel"`), highlights the active card, scrolls to the top, re-validates, recalculates `totalMinutes`, preserves `id`, `createdAt`, and `"Submitted"` status, and persists.
  - **Weekly grouped view** with per-week headers and totals.
- **Not Implemented:** Week filter toggle/navigation, shift overlap detection, overnight shifts, backend sync, or user authentication.

---

## Data Model & Validation Rules

### Stored Record (`src/types.ts`)

```ts
export type TimesheetEntry = {
  id: string;           // `${Date.now()}-${random}`
  date: string;         // "YYYY-MM-DD"
  startTime: string;    // "HH:mm" (24-hour, 00:00–23:59)
  endTime: string;      // "HH:mm" (strictly > startTime)
  breakMinutes: number; // whole integer >= 0
  note?: string;        // trimmed optional text (<= 200 chars), omitted if empty
  status: 'Submitted';
  totalMinutes: number; // integer (end - start) - breakMinutes
  createdAt: string;    // ISO-8601 timestamp
};
```

### Validation Rules (`src/lib/validation.ts`)
- **Date:** Required; must be a valid calendar date in `YYYY-MM-DD` format (rejects impossible dates such as `2025-02-30` and non-leap `2025-02-29`, while accepting `2024-02-29` and `2000-02-29`).
- **Start & End Time:** Both required in 24-hour `HH:mm` format. `end == start` is rejected, and `end < start` explicitly explains that overnight shifts are not supported.
- **Break (minutes):** Required (empty string is rejected; `"0"` is valid). Must be a non-negative whole integer (`/^\d+$/`, rejecting `"abc"`, `"1.5"`, and negatives) and strictly less than shift length so net worked time is `> 0`.
- **Note:** Optional; maximum `200` characters (`MAX_NOTE_LENGTH`).

---

## Architecture & Key Engineering Decisions

```text
App.tsx                             # SafeAreaView, KeyboardAvoidingView, error banner, state wiring
├── src/types.ts                    # Shared domain, input, validation, and WeekGroup types
├── src/theme.ts                    # Single-source colors, spacing, and border radii
├── src/lib/                        # Pure TypeScript domain logic (zero React imports)
│   ├── time.ts                     # Date/time parsing, calendar validation, integer math, formatters
│   ├── validation.ts               # Form input validation returning per-field errors
│   ├── weeks.ts                    # Monday–Sunday week calculation & newest-first grouping
│   └── entries.ts                  # Create, update, replace, and remove entry helpers
├── src/storage/
│   └── timesheetStorage.ts         # Versioned AsyncStorage persistence + runtime item validation
├── src/hooks/
│   └── useTimesheets.ts            # Mount loading, serialized writes, non-destructive save error handling
└── src/components/
    ├── TimesheetForm.tsx           # 5-field form, live total card, native iOS/Android pickers
    └── EntryList.tsx               # Outer SectionList with weekly headers, rows, Edit & Delete actions
```

### Why These Choices Were Made
1. **Integer-minute math everywhere:** Storing and summing `totalMinutes` as integers avoids floating-point rounding drift (e.g., `0.1 + 0.2`) across weekly totals. Decimal hours (`(minutes / 60).toFixed(2)`) are computed strictly at render time.
2. **String dates (`YYYY-MM-DD`) and times (`HH:mm`):** Plain strings serialize cleanly to JSON without JS `Date` timezone offsets. `getTodayDateString()` reads local calendar parts (`getFullYear`, `getMonth`, `getDate`) for midnight accuracy, while `getWeekStart()`, `getWeekEnd()`, and `formatDisplayDate()` use `Date.UTC` over parsed `(year, month, day)` tuples so DST transitions never shift days or weekdays.
3. **Pure logic separated under `src/lib/`:** Keeping `time.ts`, `validation.ts`, `weeks.ts`, and `entries.ts` free of React and native modules lets every business rule and calendar edge case run in fast deterministic Jest unit tests.
4. **Monday–Sunday weeks & same-day shifts:** `getWeekStart()` maps Monday–Sunday using `(dayOfWeek + 6) % 7` so Sunday always stays in the preceding Monday's week across month and year boundaries (e.g., `2025-01-05` belongs to `2024-12-30`). Same-day `end > start` keeps validation unambiguous inside the 2-hour scope.
5. **Platform-specific native picker handling:**
   - **Android** invokes `DateTimePickerAndroid.open()` imperatively (guarded by `androidPickerModeRef` and cleaned up on unmount), avoiding re-open loops caused by declarative `<DateTimePicker>` prop re-renders and closing immediately on selection/dismissal.
   - **iOS** presents a light-themed spinner inside a bottom-sheet `Modal` with `Cancel` and `Done` buttons (defaulting start/end pickers to `09:00`/`17:00` when unset so users can confirm a default time without scrolling first).
6. **Concurrency & data-loss safeguards:**
   - `TimesheetForm` uses a synchronous `submittingRef` guard in addition to React state to block duplicate submissions from rapid double-taps before state flushes.
   - `useTimesheets` maintains an `entriesRef`, merges any entries added before mount loading finishes, serializes writes via `writeChainRef`, and keeps unpersisted changes in memory with a `Retry`/`Dismiss` error banner if `AsyncStorage.setItem` fails.
7. **Single outer `SectionList`:** Placing the header, error banner, and `TimesheetForm` inside `SectionList`'s `ListHeaderComponent` (passed as a React element so input state and focus are preserved across re-renders) prevents React Native's nested `VirtualizedList`-inside-`ScrollView` error.

---

## Test Coverage (`npm test`)

All **8 test suites (52 tests)** pass under `npx jest`:

| Suite | Focus | Tests |
| --- | --- | --- |
| `src/lib/__tests__/time.test.ts` | `parseTime`, `isValidDate` (leap days & impossible dates), `parseBreakMinutes`, `calculateTotalMinutes`, duration/date formatters, `getTodayDateString` | 12 |
| `src/lib/__tests__/validation.test.ts` | Required fields, invalid calendar dates, `end == start`, `end < start` overnight error, bad/oversized breaks, 200-char note limit | 9 |
| `src/lib/__tests__/weeks.test.ts` | Weekday/Sunday mapping, month/leap-year/year boundaries, newest-first `groupByWeek` sorting & summing, `formatWeekRangeLabel` | 9 |
| `src/lib/__tests__/entries.test.ts` | `createTimesheetEntry`, `updateTimesheetEntry` (recalculation & cleared note omission), `replaceTimesheetEntry`, `removeTimesheetEntry` | 6 |
| `src/storage/__tests__/timesheetStorage.test.ts` | AsyncStorage mock: missing data, valid round-trip under `"timesheet.entries.v1"`, corrupted JSON, wrong shapes, mixed malformed item filtering | 5 |
| `src/hooks/__tests__/useTimesheets.test.tsx` | Full add → update → delete AsyncStorage persistence lifecycle, save failure surfacing, and `retrySave` recovery | 2 |
| `src/components/__tests__/TimesheetForm.test.tsx` | Initial clean render, submit error reveal, `"abc"`/`"1.5"` break rejection, note counter, double-tap prevention, edit mode + `Cancel` + `Save changes` | 4 |
| `src/components/__tests__/EntryList.test.tsx` | Loading state, empty state, weekly grouping & newest-first order, full `<App />` render with zero `console.error` warnings, `Edit` & `Alert` `Delete` flow | 5 |

---

## Known Limitations & Next Steps

- **RN `SafeAreaView` deprecation warning:** Importing `SafeAreaView` from `'react-native'` (RN `0.88.2`) logs a framework deprecation warning recommending `react-native-safe-area-context`. Left as-is to honor the no-extra-libraries rule; installing `react-native-safe-area-context` (`SafeAreaProvider` + `SafeAreaView`) would eliminate this warning cleanly.
- **Verification scope:** Verified via `npx tsc --noEmit`, 52 Jest unit/component tests (using AsyncStorage mock and `test-renderer`), iOS/Android Metro bundle export (`npx expo export`), and a signed `arm64-v8a` release APK build (`app-release.apk`). Physical device UI/restart QA is ready to run via Expo Go or the compiled APK.
- **Next steps beyond assessment scope:**
  1. **Overnight shifts & overlap detection:** Support cross-midnight shifts (explicit next-day indicator or end date) and warn/block overlapping intervals on the same day.
  2. **Backend sync & approvals:** Add an API client, offline mutation queue, and status transitions (`Draft` → `Submitted` → `Approved`/`Rejected`).
  3. **Device QA & automation:** Verify VoiceOver/TalkBack and dynamic text scaling on real devices, and add E2E UI tests (e.g., Maestro).

---

## How I Used AI

- **Workflow:**
  1. **Plan & align first:** Defined the data model, file layout, and edge-case assumptions (24h format, same-day shifts, Mon–Sun weeks, integer-minute storage) before writing application code.
  2. **Incremental delivery:** Implemented and tested one vertical slice at a time — Expo scaffold → pure `src/lib` modules & unit tests → AsyncStorage & `useTimesheets` hook → `TimesheetForm` → `EntryList` → audit & bug fixes → delete/edit → APK & documentation.
  3. **Audit & hardening:** Explicitly reviewed and fixed real edge cases: switching Android from declarative `<DateTimePicker>` to `DateTimePickerAndroid.open` to avoid re-open loops, adding a synchronous `submittingRef` double-tap guard + serialized AsyncStorage write queue, adding `maxHeight` on multiline notes, and verifying zero `VirtualizedList` nesting or React key errors via console spies.
- **Where I reviewed / corrected AI output:**
  - `<!-- TODO: Add specific examples where you reviewed, steered, or corrected the AI (for example: choosing native @react-native-community/datetimepicker over plain text inputs, testing the built APK on your Android phone, or reviewing edge cases). -->`
