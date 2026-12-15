# Still — Private Diary

A local-first personal diary for writing, mood tracking, and reflection across web, Windows, and iPhone.

## Features

- Create, edit, and delete entries with automatic local saving.
- Explore past days in a calendar, search entries, tag moments, and mark favorites.
- Track moods, writing history, and streaks.
- Set light or dark appearance, use reflection prompts, and export or restore backups.
- Optionally protect the diary using password-derived AES-GCM encryption.
- Install the web app on supported devices and open it offline after the initial load.

## Run the web app

From the repository root, run:

```sh
python3 -m http.server 8080 --directory web
```

Open http://localhost:8080 in a modern browser. No backend, database, or npm installation is required. For hosted use, serve the contents of `web/` over HTTPS. On an iPhone, open that HTTPS site in Safari and choose Share → Add to Home Screen.

## Build the portable HTML

```sh
python3 scripts/build.py
```

Open `build/Still.html` in your preferred current browser. File-origin storage support depends on the browser; use the same path and profile to reopen entries.

## Build Windows x64

Use Linux and GNU binutils with support for the PE/COFF `i386pep` linker target:

```sh
python3 scripts/build.py --windows
```

The unsigned executable is created at `build/Still-Diary.exe`. It extracts the bundled diary to `%LOCALAPPDATA%\StillDiary\Still.html` and opens the default browser. It is an offline launcher, not a full independent native desktop UI. The executable format and imports have been verified on Linux; execution on Windows has not yet been tested.

## Build iPhone app

The native Xcode wrapper uses SwiftUI and WebKit. Its bundled HTML is generated from shared web source:

```sh
python3 scripts/build.py --ios
```

On a Mac, open `iOS/Still.xcodeproj`, select an Apple development team under Signing & Capabilities, choose a unique bundle identifier if needed, select an iPhone and run. To export a signed IPA, archive using Xcode and choose the appropriate signed distribution method in Organizer. The source project is included; a signed IPA and device-tested build are not included.

## Data and privacy

- Diary entries stay on the device, with separate local storage per app/browser/profile.
- Use Settings → Export backup and Import backup to move data between editions. Automatic cloud synchronization is not implemented.
- Password protection uses PBKDF2-SHA-256 (310,000 iterations) and AES-GCM when Web Crypto is available; by default entries are not encrypted.
- Preserve your password because there is no recovery mechanism. Back up regularly because clearing browser storage, uninstalling an app, or changing profiles may erase entries.
- Encrypted diary backups stay encrypted; text exports are readable and not encrypted.
- The application includes no analytics or third-party resources.

## Testing

```sh
node --check web/app.js
node --check web/sw.js
node --test tests/journal.test.cjs
python3 scripts/build.py --ios
```

Node.js 22+ and Python 3.10+ are recommended. See [architecture](docs/ARCHITECTURE.md) for how the platform builds relate.
