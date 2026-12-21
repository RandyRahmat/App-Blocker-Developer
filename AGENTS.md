# AGENTS.md — App Blocker (`com.waferdev.appblocker`)

This is an Expo / React Native (SDK 58, React 19, TypeScript Strict) + Custom Local Android Kotlin Module (`modules/blocker-engine`) application.

## Core Design & Engineering Rules (WaferDev Aesthetic DNA)

1. **Offline-First & Private**: Never add analytics trackers, external servers, or forced user accounts. All app limits, short-feed rules, and usage logs remain 100% local on device.
2. **Border-First Minimalism**: Support `light`, `dark`, and true `oled` (`#000000`) themes with 8 curated accent palettes (default `teal` / Tosca `#0F766E` / `#14B8A6`). Use `1px` crisp borders (`colors.border`) across `background` → `surface` → `surfaceElevated` layers; reserve shadows strictly for floating pill toasts.
3. **Tabular Numbers**: Always set `fontVariant: ['tabular-nums']` on timers, minute counters, percentages, and statistics so digits never jitter.
4. **Custom Tactile Primitives**: Never use OS `Alert.alert`; always use `DialogContext` (`AppDialog` / pill `Toast`) and `BottomSheetModal`.
5. **Continuous Native Generation (CNG)**: Native Android code lives inside `modules/blocker-engine/android/`. Do not commit generated `/android` or `/ios` root folders.

## Commands

```bash
npx expo install <package>  # Install SDK-compatible dependencies
npx expo start              # Start Metro dev server
npx tsc --noEmit            # Run strict TypeScript check
npx expo run:android        # Build & run native Android dev client locally
```
