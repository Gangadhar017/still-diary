# Architecture

Still shares one static web implementation across the browser, the Windows offline launcher, and the iOS WebKit wrapper.

| Path | Responsibility |
|---|---|
| `web/index.html` | Accessible journal, editor, and dialog markup |
| `web/style.css` | Desktop, tablet and iPhone styling |
| `web/app.js` | State, date helpers, local persistence, journal UI, crypto, imports, and exports |
| `web/sw.js` | Offline app-shell cache |
| `web/manifest.webmanifest` | Home-screen installation metadata |
| `scripts/build.py` | Self-contained HTML generation and platform packaging |
| `windows/` | Win64 launcher source and GNU binutils build script |
| `iOS/` | SwiftUI/WebKit wrapper, Xcode settings and bundled journal |
| `tests/` | Model validation, cryptography and asset checks |

## Storage format

The `still.diary.v1` browser key holds either a versioned entry collection or an encrypted record with the salt, initialization vector and AES-GCM ciphertext. Encrypted saves are serialized to avoid overlapping writes. Diary backups use compatible versioned formats. Encrypted backups require the original password.

The iOS wrapper bridges storage to app-specific UserDefaults and file exports to the system share sheet. A diary stays local to its edition; data transfer is an explicit backup/restore operation.
