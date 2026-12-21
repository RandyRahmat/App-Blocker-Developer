<div align="center">
  <img src="./assets/icon.png" alt="App Blocker Logo" width="108" height="108" />

  # App Blocker

  **Aplikasi pembatas durasi aplikasi & pemblokir *short feeds* sosial media yang tenang, tegas, privat, dan 100% offline — bantu kamu menjaga fokus harian tanpa kehilangan fungsi penting.**

  ![Version](https://img.shields.io/badge/version-0.9.0-0F766E?style=for-the-badge)
  ![Expo](https://img.shields.io/badge/Expo-~58.1-000020?style=for-the-badge&logo=expo&logoColor=white)
  ![React Native](https://img.shields.io/badge/React_Native-0.88-61DAFB?style=for-the-badge&logo=react&logoColor=black)
  ![Kotlin](https://img.shields.io/badge/Android_Engine-Kotlin-7F52FF?style=for-the-badge&logo=kotlin&logoColor=white)
  ![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
  ![License](https://img.shields.io/badge/License-MIT-16A34A?style=for-the-badge)
</div>

---

## Kenapa App Blocker?

Menjaga produktivitas di era sekarang sering gagal bukan karena kurang niat, melainkan karena *infinite short feeds* dirancang tanpa titik henti — sementara kebanyakan aplikasi pemblokir terasa kaku seperti peringatan antivirus, mewajibkan login cloud, atau mematikan seluruh aplikasi padahal kita masih membutuhkannya untuk komunikasi dan pekerjaan.

**App Blocker** dirancang dengan identitas estetika *minimalist & tactile* yang sama dengan **Money Manager**, namun dengan jiwa produk yang berfokus penuh pada **ketenangan & kendali perhatian**:

- **100% Offline & Privat:** Seluruh aturan batas menit, jadwal fokus, deteksi *short feeds*, dan riwayat waktu layar diproses lokal di perangkat — tanpa akun, tanpa server pihak ketiga, dan tanpa pelacakan.
- **Pemblokir Short Feeds Selektif:** Menutup otomatis **Instagram Reels, YouTube Shorts, TikTok, dan Facebook Reels** tanpa mematikan akses ke Instagram DM, pencarian video tutorial panjang di YouTube, atau grup komunitas.
- **Anggaran Waktu & Pemutus Sesi (*Session Breaker*):** Batasi kuota menit harian, durasi maksimal sekali buka (*session limit*), jeda istirahat (*cooldown*), hingga frekuensi buka per hari.
- **Intervensi "Calm Shield" Berestetika OLED:** Mengganti pop-up blokir yang memicu stres dengan layar jeda minimalis beranimasi tarik napas 4 detik dan metrik pemakaian jujur.

---

## Fitur Utama

### 1. Dashboard Fokus (*Focus Budget Dial*) & Navigasi Gestur
- **Focus Budget Dial Interaktif:** Busur SVG radial yang memantau **Sisa Kuota Waktu Hari Ini** (atau hitung mundur *real-time* saat **Sesi Fokus Instan** berjalan), status **Perisai Aktif**, **Short Feed Ditahan**, **Estimasi Waktu Terselamatkan**, serta **Streak Hari Disiplin**.
- **Navigasi Geser 3 Tab & Taktil Halus:** Pindah mulus antar tab **Fokus**, **Aturan**, dan **Statistik** lewat gestur geser horizontal dengan garis indikator dinamis, ketuk ulang tab aktif untuk *scroll-to-top*, getar mikro `10ms`/`16ms`, serta modal `BottomSheet` berfisika tarik-tutup (*pull-to-dismiss*).

### 2. Pembatas Waktu Aplikasi (*App Time Limiter*)
- **Alur Aturan Bertahap (2 Langkah):** Pilih aplikasi terinstal (lengkap dengan pencarian & ikon asli perangkat) lalu atur batas waktu menggunakan *Minute Stepper* (`-5m` / `+5m`) dan chip preset cepat.
- **Kuota Harian, Pemutus Sesi & Cooldown:** Contoh: batasi aplikasi maksimal `30 menit/hari`, dengan pemutus sesi `10 menit sekali buka` lalu wajib istirahat `15 menit` sebelum bisa dibuka kembali.
- **Grup Kuota Gabungan & Peringatan Halus:** Gabungkan beberapa aplikasi dalam satu anggaran waktu bersama, dilengkapi pengingat halus saat kuota tersisa `2 menit` dan `30 detik`.

### 3. Perisai Short Feeds (*Short-Feed Shield*)
- **4 Platform Target Terkurasi:** **Instagram Reels**, **YouTube Shorts**, **TikTok**, dan **Facebook Reels**.
- **2 Mode Penanganan:**
  - **Blokir Total (*Zero-Scroll*):** Otomatis mengembalikan layar keluar dari tab Reels/Shorts disertai notifikasi singkat tanpa menutup fitur aman (DM / video panjang).
  - **Kuota Mikro (*Allowance Mode*):** Izinkan hiburan *short feed* secara terukur hanya `5–30 menit/hari`, lalu kunci otomatis saat jatah habis.

### 4. Sesi Fokus Instan, Jadwal Rutin, & Mode Komitmen
- **Sesi Fokus Instan (*Quick Focus*):** Kunci cepat aplikasi pengganggu & *short feeds* selama `15 / 25 / 45 / 60 / 90 / 120 menit` (dengan opsi *Kunci Ketat Tanpa Batal*).
- **Jadwal Fokus Mingguan:** Aktifkan blokir otomatis pada jam kerja, belajar, atau detoks sebelum tidur (mendukung rentang lintas tengah malam seperti `22:30–06:00`).
- **3 Tingkat Ketegasan (*Commitment Gate*):**
  - **Sadar (*Mindful*):** Jeda animasi tarik napas `5 detik` sebelum melonggarkan aturan.
  - **Tegas (*Friction*):** Jeda `10 detik` + wajib mengetik ulang kalimat komitmen kesadaran.
  - **Terkunci (*Strict PIN & Time-Lock*):** Dilindungi **PIN 6 digit** (`expo-secure-store`), **Biometrik**, atau **Kunci Waktu (`2 Jam` / `8 Jam`)**.

### 5. Statistik Fokus, Kalender Disiplin, Tema, & Backup
- **Grafik Fokus & Kalender Disiplin:** Pantau tren pemakaian 7 hari terakhir, rincian intervensi *short feeds*, distribusi menit per aplikasi, serta kalender bulanan penanda hari bersih sesuai kuota (*Focus Streak*).
- **Bar Status Fokus Selalu Ada (Android):** Panel notifikasi *ongoing* kustom dengan tombol `+ Fokus` berwarna mengikuti **Warna Aksen** dan teks variabel dinamis (`{sisa_kuota}`, `{terpakai}`, `{short_ditahan}`, `{streak}`, `{status_perisai}`).
- **3 Mode Tema & 8 Palet Aksen:** Pilihan tema **Terang**, **Gelap**, dan **OLED** (`#000000`) dengan **8 warna aksen** (default **Tosca** `#0F766E` / `#14B8A6`).
- **Backup & Ekspor Lokal:** Ekspor/pulihkan seluruh aturan & riwayat fokus ke `.json` serta ekspor laporan statistik harian ke `.csv`.

---

## Arsitektur Hybrid (Expo React Native + Kotlin Blocker Engine)

```mermaid
flowchart LR
    RN["UI React Native (Expo SDK 58 + TypeScript Strict)"] <-->|"Expo Modules API"| Store["BlockerConfigStore (SharedPreferences + AsyncStorage)"]
    Store <--> Engine["Kotlin Blocker Engine (modules/blocker-engine)"]

    Engine --> Usage["UsageStatsManager (Rekonsiliasi Durasi Harian)"]
    Engine --> A11y["FocusAccessibilityService (Event-Driven & Throttled)"]
    A11y -->|"Kuota / Sesi Habis"| Shield["CalmShieldActivity (Breathing Ring OLED UI)"]
    A11y -->|"Reels / Shorts Terdeteksi"| Back["Auto-Back + Pengingat Halus"]
```

### Struktur Direktori Utama

```text
App-Blocker-Developer/
├── App.tsx                           # Shell utama, Top Bar, 3-Tab Animated Pager, & Global Modals
├── app.json / app.config.js          # Konfigurasi Expo CNG (com.waferdev.appblocker)
├── modules/
│   └── blocker-engine/               # Custom Local Expo Module (Android Kotlin)
│       ├── index.ts                  # Typed TypeScript bridge (safe fallback di Expo Go / Web)
│       └── android/                  # FocusAccessibilityService, ShortFeedDetector, CalmShieldActivity,
│                                     # BlockerConfigStore, FocusNotificationHelper, & BlockerEngineModule
└── src/
    ├── components/                   # FocusBudgetDial, AppLimitCard, ShortFeedShieldCard, RuleBuilderModal,
    │                                 # QuickFocusModal, CommitmentGateModal, PermissionSetupSheet,
    │                                 # DisciplineCalendar, SettingsModal, BottomSheetModal, AppDialog, PinPad
    ├── constants/                    # theme.ts (Light/Dark/OLED + 8 Aksen) & defaults.ts
    ├── context/                      # ThemeContext.tsx & DialogContext.tsx (Dialog + Floating Pill Toast)
    ├── hooks/                        # useBlockerData.ts & useEngineHealth.ts
    ├── screens/                      # FocusDashboardScreen.tsx, RulesScreen.tsx, & InsightsScreen.tsx
    ├── services/                     # storage.ts, commitmentLock.ts, notifications.ts, & backup.ts
    ├── types/                        # blocker.ts
    └── utils/                        # timeFormat.ts & haptics.ts
```

---

## Cara Menjalankan Proyek

### 1. Instalasi & Verifikasi Tipe
```bash
npm install
npm run typecheck
```

### 2. Pratinjau Antarmuka Cepat (Metro / Expo Go / Web)
Seluruh tampilan UI, animasi gestur 3 tab, sistem tema OLED + 8 aksen, kalender disiplin, dan *Commitment Gate* memiliki *graceful fallback* sehingga bisa langsung dicoba:
```bash
npx expo start
```

### 3. Build Android Native (Untuk Mengaktifkan Mesin Pemblokir & Short-Feed Shield)
Karena fitur pemantauan `UsageStatsManager`, `FocusAccessibilityService`, dan `CalmShieldActivity` berjalan melalui modul native Kotlin lokal (`modules/blocker-engine`), jalankan Development Build di perangkat Android atau via EAS Build:
```bash
# Build & jalankan langsung ke HP Android yang terhubung USB Debugging:
npx expo run:android

# Atau build file APK installable melalui EAS Cloud:
npx eas-cli@latest build --platform android --profile preview
```

Setelah aplikasi terpasang di Android, buka kartu **"Aktifkan izin sistem"** di halaman utama (atau melalui **Pengaturan → Mesin Pemblokir Android**) untuk mengaktifkan **Usage Access** dan **Accessibility Service**.

---

## Lisensi

Proyek ini dirilis di bawah lisensi [MIT](./LICENSE).
