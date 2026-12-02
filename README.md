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

**VNDB Mobile** delivers a fast, native mobile interface for exploring the Visual Novel Database powered directly by the official **VNDB Kana API v2**. Designed around a deep obsidian editorial theme, it surfaces comprehensive visual novel metadata—including screenshots, staff credits, voice cast, releases, categorized tags, related titles, character traits, and community quotes—alongside built-in NSFW blur protection, spoiler controls, and personal VNDB list synchronization.

---

## Features

### Discovery Hub (`Discover`)
- **Curated Categories**: Switch seamlessly between **Top Rated** (Bayesian rating with ≥ 50 votes), **Most Popular**, **New Releases**, and **Upcoming** titles.
- **Featured Spotlight**: Editorial hero card highlighting the lead title of each category with developer info, rating, vote count, release year, playtime estimate, and synopsis preview.
- **Random Community Quote**: Interactive VNDB quote banner (`POST /quote`) with one-tap refresh and deep navigation straight to the source visual novel.
- **Live Database Metrics**: Displays real-time VNDB database counts (`GET /stats`) alongside pull-to-refresh, pulsing skeleton loaders, and infinite scrolling.

### Advanced Search & Filtering (`Search`)
- **Dual Search Modes**: Search across both **Visual Novels** and **Characters** with debounced queries and infinite pagination.
- **Multi-Facet Filter Sheet**: Filter visual novels by **Sort Order** (Relevance, Top Rated, Most Popular, Newest, Title A–Z), **Playtime Length**, **Language**, **Platform**, **Development Status**, and live-searched **VNDB Tags**.
- **Quick Collections & History**: One-tap discovery presets (e.g., *English Classics*, *Mystery & Suspense*, *Sci-Fi Epics*, *Short & Sweet*, *Nintendo Switch*) and persisted recent search history.

### Comprehensive Visual Novel Details (`Details`)
- **Editorial Header & Metrics Strip**: Backdrop cover with floating poster lockup, development status pill, Bayesian rating & vote count, exact average playtime, formatted release date, and language count—plus native **Share** and **Open on VNDB** actions.
- **Overview Tab**:
  - **VNDB BBCode Synopsis**: Properly parses `[b]`, `[i]`, `[u]`, `[s]`, `[url]`, `[quote]`, `[code]`, and interactive tap-to-reveal inline `[spoiler]` blocks.
  - **Screenshot Gallery & Lightbox**: Horizontal preview carousel with full-screen modal lightbox viewer showing image index and resolution.
  - **Structured Metadata**: Developers (with producer type), VNDB ID, aliases, tappable platform chips, available languages, Bayesian vs. raw average rating breakdown, playtime vote breakdown, external links, and top community quotes.
- **Cast Tab**: Role-filtered characters (*Protagonist*, *Main*, *Side*, *Cameo*) paired automatically with their **Voice Actors (Seiyuu)**, complete with spoiler level controls and pagination.
- **Releases Tab**: Filterable by *All*, *Official*, *English*, and *Patches*—displaying age ratings, official/patch/freeware/uncensored badges, language & MTL indicators, platforms, voicing level, resolution, engine, publisher, and release links.
- **Tags Tab**: Filter by category (*Content*, *Technical*, *Sexual*) and spoiler threshold (`0`, `≤ 1`, `≤ 2`), with visual tag score bars and tap-to-search navigation.
- **Staff Tab**: Credits organized cleanly by role (*Director*, *Scenario*, *Character Design*, *Artist*, *Composer*, *Vocals*, etc.) plus a tappable **Voice Cast** directory.
- **Related Tab**: Browse sequels, prequels, fandiscs, side stories, and same-setting titles with stackable detail navigation.

### Character Dossiers (`CharacterDetails`)
- **Full Character Profile**: Displays portrait art, romanized & original script names, aliases, and voice actor banner.
- **Biographical & Physical Stats**: Age, birthday, gender/sex (spoiler-aware), blood type, height, weight, and measurements/cup size when available.
- **Categorized Traits**: Grouped by VNDB trait groups (*Hair*, *Eyes*, *Body*, *Personality*, *Role*, etc.) with live spoiler controls and safe-mode filtering.
- **VN Appearances**: Tappable list of visual novels the character appears in with role badges and ratings.

### Personal Lists & Preferences (`Profile`)
- **VNDB Account Integration**: Authenticate via a personal VNDB API token to view your list stats (finished count, voted count, average score, logged playtime), filter by custom/built-in VNDB labels with live counts, and sort by recency, personal score, global rating, or title.
- **Full List Management**: Update reading status (`Playing`, `Finished`, `Stalled`, `Dropped`, `Wishlist`, `Blacklist`), submit or clear scores (`1–10`), save personal notes, or remove entries directly from any VN's Details page.
- **Content Safety & Spoiler Controls**: Persistent **Safe Mode** (blurs covers and screenshots flagged for sexual or graphic violence with optional tap-to-reveal) and configurable **Default Spoiler Level**, accessible with or without signing in.

---

## Tech Stack

| Layer | Technology | Version |
| :--- | :--- | :--- |
| **Framework** | [Expo](https://docs.expo.dev/versions/v56.0.0/) & [React Native](https://reactnative.dev/) | SDK `~56.0` / RN `0.85.3` |
| **Language** | [TypeScript](https://www.typescriptlang.org/) (`strict: true`) | `~6.0.3` |
| **UI & Rendering** | React `19.2.3`, `expo-linear-gradient`, `expo-status-bar`, `react-native-safe-area-context` | SDK 56 compatible |
| **Navigation** | [React Navigation v7](https://reactnavigation.org/) (`native`, `native-stack`, `bottom-tabs`) | `^7.x` |
| **Icons** | [Lucide React Native](https://lucide.dev/) (`lucide-react-native` + `react-native-svg`) | `^1.18.0` |
| **Persistence** | `@react-native-async-storage/async-storage` | `2.2.0` |
| **Backend API** | [VNDB Kana API v2](https://api.vndb.org/kana) (`https://api.vndb.org/kana`) | REST / JSON |

---

## Project Structure

```text
vndb-mobile/
├── App.tsx                              # Root providers (SafeArea, Preferences, Navigation, StatusBar)
├── app.json                             # Expo SDK 56 app configuration (dark mode, plugins)
├── index.ts                             # Expo entry point
├── package.json                         # Dependencies & scripts
├── tsconfig.json                        # Strict TypeScript configuration
└── src/
    ├── api/
    │   └── vndb.ts                      # Typed VNDB Kana API v2 client & data models
    ├── components/
    │   ├── LightboxModal.tsx            # Fullscreen screenshot viewer modal
    │   ├── SafeImage.tsx                # NSFW/violence blur-guarded image component
    │   ├── SkeletonLoader.tsx           # Pulsing loading skeleton components
    │   ├── VnCard.tsx                   # 2-column visual novel poster card
    │   ├── VndbText.tsx                 # VNDB BBCode & interactive spoiler renderer
    │   └── animations/
    │       ├── FadeInView.tsx           # Staggered entrance fade/slide animation
    │       └── ScaleButton.tsx          # Tactile spring-pressable wrapper
    ├── context/
    │   └── PreferencesContext.tsx       # Persistent Safe Mode, spoiler level & search history
    ├── navigation/
    │   └── types.ts                     # Strongly typed React Navigation param lists
    ├── screens/
    │   ├── HomeScreen.tsx               # Discover hub (categories, spotlight, quotes, grid)
    │   ├── SearchScreen.tsx             # VN & Character search + multi-facet filter sheet
    │   ├── DetailsScreen.tsx            # 6-tab Visual Novel detail experience
    │   ├── CharacterDetailsScreen.tsx   # Full character dossier, traits & appearances
    │   └── ProfileScreen.tsx            # VNDB token auth, user dashboard & app preferences
    ├── theme/
    │   └── colors.ts                    # Obsidian dark palette, spacing, radii & typography
    └── utils/
        └── vndbFormatters.ts            # Human-readable VNDB enum, date & playtime formatters
```

---

## Getting Started

### Prerequisites

- **Node.js** `>= 20.19.4` (required by Expo SDK 56 / React Native 0.85)
- **npm** (or compatible package manager)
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

> **Expo SDK 56 Note**: For iOS and Android development beyond quick local testing, Expo recommends using [development builds](https://docs.expo.dev/develop/development-builds/introduction/) or installing Expo Go for SDK 56 via the Expo CLI (`npx expo start` / `eas go`).

### Verification & Type Checking

Run the TypeScript compiler in strict mode to verify types across the codebase:

```bash
npx tsc --noEmit
```

To verify a production web bundle export:

```bash
npx expo export --platform web
```

---

## VNDB Authentication Setup

Browsing, searching, and viewing visual novel & character details require **no authentication**. To access and manage your personal VNDB lists:

1. Sign in to [vndb.org](https://vndb.org) and visit **[vndb.org/u/tokens](https://vndb.org/u/tokens)** (*My Profile → Applications*).
2. Create a new Personal Access Token with the following permissions:
   - `listread` — required to view private labels and personal list entries.
   - `listwrite` — required to change reading status, submit/clear votes, edit notes, and remove entries.
3. Open the **Profile** tab in VNDB Mobile, paste your token, and tap **Sign In with Token**.

Your token is persisted locally on-device via `AsyncStorage` and transmitted only in the `Authorization: Token <token>` header directly to `https://api.vndb.org/kana`.

---

## API Attribution & Rate Limits

This application is an unofficial client powered by the public **[VNDB Kana API v2](https://api.vndb.org/kana)**.

- **Endpoints used**: `POST /vn`, `POST /character`, `POST /release`, `POST /tag`, `POST /quote`, `GET /stats`, `GET /user`, `GET /authinfo`, `GET /ulist_labels`, `POST /ulist`, `PATCH /ulist/{id}`, and `DELETE /ulist/{id}`.
- **Rate Limits**: VNDB allows up to 200 requests per 5 minutes for non-commercial use. Search inputs are debounced and detail queries are batched to keep requests lightweight and respectful of API limits.
- All visual novel metadata and artwork belong to their respective creators and are provided under the [VNDB Data License](https://vndb.org/d11).

---

## Contributing

Contributions, bug reports, and feature suggestions are welcome!

1. Fork the repository
2. Create a feature branch (`git checkout -b feat/your-feature`)
3. Make your changes and verify `npx tsc --noEmit` passes with zero errors
4. Commit your changes and open a Pull Request

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.
