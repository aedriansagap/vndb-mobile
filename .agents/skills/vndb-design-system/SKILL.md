---
name: vndb-design-system
description: >-
  Follow the vndb-mobile visual design system, Obsidian dark theme tokens,
  Safe Mode image rules, VNDB BBCode rendering, animation primitives, and React
  Navigation v7 patterns. Use whenever building or restyling screens and
  components in src/screens/ or src/components/.
---

# `vndb-mobile` Design System & UI Conventions

## 1. Design Tokens (`src/theme/colors.ts`)

Always import tokens from `src/theme/colors.ts` (`colors`, `spacing`, `borderRadius`, `typography`). Never scatter raw hex values when a token fits.

- **Obsidian Surface Hierarchy**:
  - `colors.background` (`#09090F`) — Root screen canvas
  - `colors.surface` (`#13131E`) — Cards, tab bar, sheets
  - `colors.surfaceElevated` (`#1C1C2B`) — Elevated controls, badges, skeletons, pills
  - `colors.surfaceLight` (`#27273A`) — Active/pressed chips, hidden spoiler blocks
- **Brand & Accent Semantics**:
  - `colors.primary` (`#FF2E93`) — Primary CTA, active tab, spoiler badge accent
  - `colors.secondary` (`#00E5FF`) — Links, playtime chips, inline code, secondary highlights
  - `colors.accent` (`#8B5CF6`) — Secondary categorical accent
  - `colors.gold` (`#FFB800`) — Ratings / star badges
  - Each brand/status color has `*Muted` (translucent fill) and `*Border` variants for dark-mode glass chips.
- **Text & Hairlines**:
  - `colors.text` -> `colors.textSecondary` -> `colors.textMuted` -> `colors.textSubtle`
  - `colors.border` (`rgba(255,255,255,0.08)`) and `colors.borderStrong` (`rgba(255,255,255,0.16)`)

## 2. Mandatory Safety & Content Components

### All VNDB Artwork -> `SafeImage` (`src/components/SafeImage.tsx`)
Never render VN covers, character portraits, or screenshot previews with a raw `<Image>`.
- Pass `uri`, `sexual={image?.sexual}`, and `violence={image?.violence}`.
- Sensitivity threshold is centralized in `isSensitiveImage(sexual, violence)` (`sexual >= 1 || violence >= 1.5`) and controlled by `usePreferences().blurNsfw`.
- Use `compactBadge` on dense 2-column grid cards (`VnCard`) and `allowReveal` on detail/gallery previews.

### All VNDB Text & Synopses -> `VndbText` (`src/components/VndbText.tsx`)
Never render raw VNDB descriptions directly in `<Text>`.
- `VndbText` parses `[b]`, `[i]`, `[u]`, `[s]`, `[code]`, `[quote]`, `[raw]`, `[url]`, and interactive tap-to-reveal `[spoiler]` tags, resolving relative `/...` links against `https://vndb.org`.

### Spoiler Level Awareness (`src/context/PreferencesContext.tsx`)
Read `defaultSpoilerLevel` (`0 | 1 | 2`) via `usePreferences()` when initializing spoiler filters for tags, traits, or character details.

## 3. Shared UI & Motion Primitives

Reuse existing components before inventing new ones:
- **Cards**: `VnCard` (`src/components/VnCard.tsx`) for 2-column poster grids (with `LinearGradient` editorial scrim, rating/year badges, developer/length row).
- **Loading**: `SkeletonBox` and `VnGridSkeleton` (`src/components/SkeletonLoader.tsx`) for pulsing dark-mode loading states.
- **Gallery**: `LightboxModal` (`src/components/LightboxModal.tsx`) for fullscreen image viewing.
- **Motion**:
  - `FadeInView` (`src/components/animations/FadeInView.tsx`) for staggered entrance (`useNativeDriver: true`).
  - `ScaleButton` (`src/components/animations/ScaleButton.tsx`) for spring-pressable cards and buttons (`useNativeDriver: true`).
- **Icons**: `lucide-react-native` exclusively (keep stroke/sizing crisp and matched to typography).

## 4. Navigation & Safe Area Conventions

- Navigation uses **React Navigation v7** (`src/navigation/types.ts`: `RootStackParamList`, `MainTabParamList`) — NOT Expo Router.
- Stack and tab navigators set `headerShown: false`. Every screen must pad custom headers/footers with `useSafeAreaInsets()` from `react-native-safe-area-context`.
- Root theme is dark (`AppDarkTheme` in `App.tsx`, `<StatusBar style="light" />`).

## 5. Screen Modularity Rule

`DetailsScreen.tsx` (~79 KB), `SearchScreen.tsx` (~41 KB), and `ProfileScreen.tsx` (~35 KB) are already large. When adding new sections, tabs, modals, or sheets, extract focused subcomponents under `src/components/` (or a feature subfolder) rather than appending inline blocks to those screen files.
