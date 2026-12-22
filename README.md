<div align="center">

# VNDB Mobile

**A modern, dark-first React Native & Expo companion app for the [Visual Novel Database (VNDB)](https://vndb.org).**

[![Expo SDK 56](https://img.shields.io/badge/Expo-SDK%2056-000020?style=flat-square&logo=expo&logoColor=white)](https://docs.expo.dev/versions/v56.0.0/)
[![React Native 0.85](https://img.shields.io/badge/React%20Native-0.85-61DAFB?style=flat-square&logo=react&logoColor=black)](https://reactnative.dev/)
[![TypeScript 6](https://img.shields.io/badge/TypeScript-6.0-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![VNDB Kana API v2](https://img.shields.io/badge/API-VNDB%20Kana%20v2-FF2E93?style=flat-square)](https://api.vndb.org/kana)
[![License: MIT](https://img.shields.io/badge/License-MIT-10B981?style=flat-square)](LICENSE)

</div>

---

## Overview

**VNDB Mobile** delivers a fast, native mobile interface for exploring the Visual Novel Database powered directly by the official **VNDB Kana API v2**. Designed around a deep obsidian editorial theme, it pairs comprehensive visual novel metadata—screenshots, staff credits, voice cast, releases, categorized tags, related titles, character traits, and community quotes—with offline-first caching, hardware-backed token storage, NSFW blur protection, spoiler controls, and full personal VNDB list management.

---

## Features

### Discovery Hub (`Discover`)
- **Curated Categories**: Switch between **Top Rated** (Bayesian rating with ≥ 50 votes), **Most Popular**, **New Releases**, and **Upcoming** titles.
- **Featured Spotlight**: Editorial hero card highlighting the lead title of each category with developer info, rating, vote count, release year, playtime estimate, and synopsis preview.
- **Random Community Quote**: Interactive VNDB quote banner (`POST /quote`) with one-tap refresh and direct navigation to both the source visual novel and quoted character.
- **Live Database Metrics**: Real-time VNDB database counts (`GET /stats`) alongside pull-to-refresh, pulsing skeleton loaders, and infinite scrolling.

### Advanced Search & Filtering (`Search`)
- **Dual Search Modes**: Search across both **Visual Novels** and **Characters** with debounced queries and infinite pagination.
- **Multi-Facet Filter Sheet**: Filter visual novels by **Sort Order** (Relevance, Top Rated, Most Popular, Newest, Title A–Z), **Multi-Tag Include (`+`) & Exclude (`−`)**, **Release Era / Year Range**, **Minimum Rating** (`7.0+` to `8.5+`), **Playtime Length**, **Language**, **Platform**, **Developer**, and **Development Status**.
- **Quick Collections & History**: One-tap discovery presets (e.g., *English Classics*, *Mystery & Suspense*, *Sci-Fi Epics*, *Short & Sweet*, *2020s Masterpieces*, *Nintendo Switch*) and persisted recent search history.

### Comprehensive Visual Novel Details (`Details`)
- **Editorial Header & Metrics Strip**: Backdrop cover with floating poster lockup, development status pill, Bayesian rating & vote count, exact average playtime, formatted release date, and language count—plus **Offline Bookmark**, native **Share**, and **Open on VNDB** actions.
- **Personal List Card (`MyListCard`)**: Update reading status (`Playing`, `Finished`, `Stalled`, `Dropped`, `Wishlist`, `Blacklist`), toggle custom VNDB labels, rate with **0.1 decimal precision** (`1.0`–`10.0` via whole-score pills plus `−0.5` / `−0.1` / `+0.1` / `+0.5` fine-tuning), edit personal notes, or remove entries.
- **Overview Tab**:
  - **Stack-Based VNDB BBCode Synopsis**: Safely renders `[b]`, `[i]`, `[u]`, `[s]`, `[url]`, `[quote]`, `[code]`, internal VN/character/staff links, and nested tap-to-reveal `[spoiler]` blocks.
  - **Swipeable Screenshot Gallery & Lightbox**: Horizontal preview carousel with full-screen swipeable lightbox viewer showing image index and resolution.
  - **Similar Visual Novels**: Tag-driven horizontal poster rail surfacing related highly rated visual novels.
  - **Structured Metadata**: Tappable developers, languages, platforms, VNDB ID, aliases, Bayesian vs. raw average rating breakdown, playtime vote breakdown, external links, and top community quotes with tappable character links.
- **Lazy-Loaded Cast & Releases Tabs**: Cast (role-filtered characters paired with Seiyuu) and Releases (*All*, *Official*, *English*, *Patches* with age ratings, MTL indicators, voicing, engine, and links) fetch on demand when selected to stay responsive and preserve VNDB rate limits.
- **Tags, Staff & Related Tabs**: Categorized tag score bars with spoiler filtering, role-grouped tappable staff credits and voice cast directory, and stackable navigation into sequels, prequels, fandiscs, and side stories.

### Character & Staff / Seiyuu Dossiers (`CharacterDetails`, `StaffDetails`)
- **Full Character Profile**: Portrait art, romanized & original script names, aliases, tappable voice actor banner, biographical & physical stats, categorized traits with live spoiler controls, and tappable VN appearance cards.
- **Staff & Seiyuu Dossier**: Dedicated `POST /staff` profile with biography (`VndbText`), aliases, external links, paginated **Credited Visual Novels** (with role badges), and paginated **Voiced Characters** (with character portraits).

### Personal Lists, Score Distribution, Offline Mode & Deep Linking (`Profile`)
- **VNDB Account Integration**: Authenticate via a personal VNDB API token to view list stats (finished count, voted count, average score, logged playtime), a `1–10` **Score Distribution** histogram, filter by built-in and custom VNDB labels with live counts, search locally across your loaded list, and sort by recency, personal score, global rating, or title.
- **Offline Bookmarks & Network Banner**: Bookmark any visual novel locally on-device—available even without signing in or while offline—accompanied by a live `expo-network` offline indicator banner.
- **Offline-First Query Cache & Reset**: Public VNDB browse/detail queries persist across app restarts via TanStack Query + `AsyncStorage` (24-hour cache), with one-tap **Clear Offline Cache** in Preferences while private user list queries stay memory-only.
- **Deep Linking**: Open `vndbmobile://v...`, `/c...`, `/s...` and `https://vndb.org/v...`, `/c...`, `/s...` links directly inside the app.
- **Content Safety & Spoiler Controls**: Persistent **Safe Mode** (blurs covers and screenshots flagged for sexual or graphic violence with optional tap-to-reveal) and configurable **Default Spoiler Level**.

---

## Tech Stack

| Layer | Technology | Version |
| :--- | :--- | :--- |
| **Framework** | [Expo](https://docs.expo.dev/versions/v56.0.0/) & [React Native](https://reactnative.dev/) | SDK `~56.0.24` / RN `0.85.3` |
| **Language** | [TypeScript](https://www.typescriptlang.org/) (`strict: true`) | `~6.0.3` |
| **Data & Offline Cache** | [TanStack Query](https://tanstack.com/query/latest) + `AsyncStorage` persister | `^5.108` |
| **Media, Network & Feedback** | `expo-image`, `expo-network`, `expo-linear-gradient`, `expo-haptics`, `expo-status-bar` | SDK 56 |
| **Secure Storage** | `expo-secure-store` (token storage) + `@react-native-async-storage/async-storage` | `~56.0.4` / `2.2.0` |
| **Navigation & Deep Links** | [React Navigation v7](https://reactnavigation.org/) (`native`, `native-stack`, `bottom-tabs`) | `^7.x` |
| **Icons** | [Lucide React Native](https://lucide.dev/) (`lucide-react-native` + `react-native-svg`) | `^1.18.0` |
| **Testing** | [Jest](https://jestjs.io/) (`jest-expo`) & [React Native Testing Library v14](https://callstack.github.io/react-native-testing-library/) | `~29.7` / `^14.1` |
| **Backend API** | [VNDB Kana API v2](https://api.vndb.org/kana) (`https://api.vndb.org/kana`) | REST / JSON |

---

## Project Structure

```text
vndb-mobile/
├── .github/workflows/
│   ├── ci.yml                           # PR & main CI: typecheck, Jest tests, web bundle export
│   └── android-release.yml              # Standalone Android APK build & GitHub Release workflow
├── docs/
│   └── RELEASE_SIGNING.md               # Production Android keystore signing setup guide
├── App.tsx                              # Root providers, OfflineBanner, deep linking & stack navigation
├── app.json                             # Expo SDK 56 app configuration, scheme & Android intent filters
├── jest.setup.ts                        # Global Jest mocks for Expo & native modules
├── package.json                         # Dependencies, scripts & Jest configuration
├── tsconfig.json                        # Strict TypeScript 6 configuration
└── src/
    ├── api/
    │   └── vndb.ts                      # Typed VNDB Kana API v2 client with retry & AbortSignal support
    ├── components/
    │   ├── ErrorBoundary.tsx            # Root crash fallback with recovery action
    │   ├── LightboxModal.tsx            # Fullscreen swipeable screenshot viewer modal
    │   ├── OfflineBanner.tsx            # Live expo-network offline indicator banner
    │   ├── SafeImage.tsx                # expo-image wrapper with NSFW/violence blur guard
    │   ├── SkeletonLoader.tsx           # Pulsing loading skeleton components
    │   ├── VnCard.tsx                   # 2-column visual novel poster card
    │   ├── VndbText.tsx                 # Stack-based VNDB BBCode & interactive spoiler renderer
    │   ├── animations/
    │   │   ├── FadeInView.tsx           # Staggered entrance fade/slide animation
    │   │   └── ScaleButton.tsx          # Tactile spring-pressable wrapper
    │   ├── details/
    │   │   ├── MyListCard.tsx           # Status, custom labels, 0.1 decimal score & notes editor
    │   │   ├── OverviewTab.tsx          # Synopsis, screenshots, Similar VNs, metadata, links & quotes
    │   │   ├── CharactersTab.tsx        # Role-filtered cast & Seiyuu list
    │   │   ├── ReleasesTab.tsx          # Filterable release cards
    │   │   ├── TagsTab.tsx              # Category/spoiler filtered tag score list
    │   │   ├── StaffTab.tsx             # Grouped tappable staff credits & voice cast directory
    │   │   └── RelatedTab.tsx           # Related visual novels list
    │   ├── search/
    │   │   ├── SearchFilterModal.tsx    # Multi-tag include/exclude, year range, rating & facet filters
    │   │   └── CharacterResultCard.tsx  # Character search result card
    │   └── profile/
    │       ├── TokenLoginCard.tsx       # VNDB personal access token login card
    │       ├── PreferencesModal.tsx     # Safe Mode, spoiler level, search history & cache reset
    │       ├── ScoreDistributionBar.tsx # Compact 1–10 personal rating histogram
    │       ├── UserListRow.tsx          # Personal VNDB list entry card
    │       └── BookmarkRow.tsx          # Offline saved bookmark card
    ├── context/
    │   ├── AuthContext.tsx              # VNDB token lifecycle, authinfo & user labels
    │   ├── BookmarksContext.tsx         # Persistent offline VN bookmarks
    │   └── PreferencesContext.tsx       # Persistent Safe Mode, spoiler level & search history
    ├── navigation/
    │   ├── linking.ts                   # vndbmobile:// & vndb.org deep link path parser & config
    │   └── types.ts                     # Strongly typed React Navigation v7 param lists
    ├── query/
    │   └── queryClient.ts               # TanStack Query client, cache reset & AsyncStorage persistence
    ├── screens/
    │   ├── HomeScreen.tsx               # Discover hub (categories, spotlight, quotes, grid)
    │   ├── SearchScreen.tsx             # VN & Character search coordinator
    │   ├── DetailsScreen.tsx            # Visual Novel detail coordinator
    │   ├── CharacterDetailsScreen.tsx   # Full character dossier, traits & appearances
    │   ├── StaffDetailsScreen.tsx       # Staff & Seiyuu dossier, credited VNs & voiced roles
    │   └── ProfileScreen.tsx            # VNDB dashboard, bookmarks & preferences coordinator
    ├── theme/
    │   └── colors.ts                    # Obsidian dark palette, spacing, radii & typography
    ├── utils/
    │   ├── haptics.ts                   # Cross-platform haptic feedback helpers
    │   ├── tokenStorage.ts              # expo-secure-store token storage with legacy migration
    │   └── vndbFormatters.ts            # Human-readable VNDB enum, date & playtime formatters
    └── __tests__/                       # Jest + RNTL v14 unit and component test suites
```

---

## Getting Started

### Prerequisites

- **Node.js** `>= 20.19.4` (Node 22 recommended for Expo SDK 56 / React Native 0.85)
- **npm**
- An Android emulator/device, iOS simulator/device (macOS + Xcode 26.4+), or modern web browser

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/aedriansagap/vndb-mobile.git
   cd vndb-mobile
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start the Expo development server**
   ```bash
   npx expo start
   ```

   Or launch a specific target directly:
   ```bash
   npm run android   # Launch on Android device or emulator
   npm run ios       # Launch on iOS simulator (macOS)
   npm run web       # Launch in web browser
   ```

> **Expo SDK 56 Note**: For iOS and Android development beyond quick local testing, Expo recommends using [development builds](https://docs.expo.dev/develop/development-builds/introduction/) or installing Expo Go for SDK 56 via the Expo CLI (`npx expo start`).

### Verification, Testing & Bundling

Run strict TypeScript typechecking, the Jest + RNTL v14 test suite, and a production web bundle verification:

```bash
npm run typecheck                  # Strict TypeScript check (tsc --noEmit)
npm test -- --watchAll=false       # Run unit & component tests
npx expo export --platform web     # Verify full Metro production bundle
```

---

## Android APK Releases & Signing

Standalone Android APKs are built and published automatically via GitHub Actions (`.github/workflows/android-release.yml`) whenever a `v*` tag is pushed or the workflow is manually dispatched from the **Actions** tab.

- **Pre-built APKs**: Download the latest APK directly from the [GitHub Releases](https://github.com/aedriansagap/vndb-mobile/releases) page.
- **Production Keystore Signing**: By default, CI signs APKs with a debug test keystore for easy sideloading. To sign releases with your own persistent Android release keystore, follow [docs/RELEASE_SIGNING.md](docs/RELEASE_SIGNING.md).

---

## VNDB Authentication Setup

Browsing, searching, bookmarking, and viewing visual novel & character details require **no authentication**. To access and manage your personal VNDB lists:

1. Sign in to [vndb.org](https://vndb.org) and visit **[vndb.org/u/tokens](https://vndb.org/u/tokens)** (*My Profile → Applications*).
2. Create a new Personal Access Token with the following permissions:
   - `listread` — required to view private labels and personal list entries.
   - `listwrite` — required to change reading status, submit/clear votes, edit notes, and remove entries.
3. Open the **Profile** tab in VNDB Mobile, paste your token, and tap **Sign In with Token**.

On iOS and Android, your token is stored securely in the system keystore/keychain via `expo-secure-store` (with automatic migration from legacy `AsyncStorage` tokens) and transmitted only in the `Authorization: Token <token>` header directly to `https://api.vndb.org/kana`.

---

## API Attribution & Rate Limits

This application is an unofficial client powered by the public **[VNDB Kana API v2](https://api.vndb.org/kana)**.

- **Endpoints used**: `POST /vn`, `POST /character`, `POST /staff`, `POST /release`, `POST /tag`, `POST /quote`, `GET /stats`, `GET /user`, `GET /authinfo`, `GET /ulist_labels`, `POST /ulist`, `PATCH /ulist/{id}`, and `DELETE /ulist/{id}`.
- **Rate Limits**: VNDB allows up to 200 requests per 5 minutes for non-commercial use. Search inputs are debounced, tabs lazy-load heavy queries, and TanStack Query persists public responses offline for 24 hours to minimize redundant API calls.
- All visual novel metadata and artwork belong to their respective creators and are provided under the [VNDB Data License](https://vndb.org/d11).

---

## Contributing

Contributions, bug reports, and feature suggestions are welcome!

1. Fork the repository
2. Create a feature branch (`git checkout -b feat/your-feature`)
3. Make your changes and verify `npm run typecheck` and `npm test -- --watchAll=false` pass with zero errors
4. Commit your changes and open a Pull Request

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.
