# Riot Account Switcher

A sleek TypeScript + Node.js (Electron + React) account switcher for Riot Games / League of Legends, referencing TcNoAccSwitcher's session-swapping approach. TcNo has become quite bloated due to the focus on being an AIO solution, reducing the time for maintenance of specific launchers or UI improvements.

<img width="2752" height="1536" alt="Banner" src="https://github.com/user-attachments/assets/8a7e72ae-f4d7-4ecd-90de-9737acbfb715" />


## Features

- **Add New Account**: Closes running Riot/League executables, clears live auth files (`RiotGamesPrivateSettings.yaml`, `Cookies`, `Sessions`), opens a fresh Riot Client for login, auto-detects when login completes, and lets you customize the name & logo before saving.
- **One-Click Account Switch**: Closes all running Riot & League processes (`LeagueClient.exe`, `LeagueClientUx.exe`, `League of Legends.exe`, `RiotClientServices.exe`, `RiotClientUx.exe`, etc.), syncs rotated outgoing tokens, swaps session files and `HKCU\Software\Riot Games` registry snapshot (if present), and launches Riot Client or League of Legends directly.
- **Customisable Names & Logos**:
  - Includes all 11 League of Legends rank emblems (`Unranked` through `Challenger`) as crisp Hextech vector icons.
  - Supports uploading or dropping custom images (`PNG`, `JPG`, `WebP`, `SVG`, `ICO`).
- **Desktop Shortcuts**: Creates a Windows `.lnk` shortcut directly on the Desktop using the exact account name (and nothing else) as the shortcut name, and converts the account's logo (rank or custom image) into a multi-size `.ico` icon. Double-clicking the shortcut switches headlessly without opening the UI.
- **Auto Detection:** Auto detects IGN#Tag and suggests it as alias. Auto detects account server and remembers it.

## Scripts

```bash
# Development (Vite + Electron watch)
npm run dev

# Type-check & production build + launch
npm run typecheck
npm start

# Build Windows NSIS .exe installer locally (outputs to release/)
npm run dist:win
```

## GitHub Actions Release & SignPath Code Signing

Pushing a version tag (e.g., `v1.0.0`) triggers [release.yml](.github/workflows/release.yml) to compile the app, build `RiotAccountSwitcher-Setup-<version>.exe`, optionally sign it via SignPath (if variables set), and publish it to GitHub Releases. You can also trigger it manually from the **Actions** tab (`workflow_dispatch`).

### Code Signing Policy

Free code signing provided by [SignPath.io](https://signpath.io), certificate by [SignPath Foundation](https://signpath.org).

- **Build & Signing Pipeline:** Releases are built exclusively by GitHub Actions from public commits/tags in `Lumi-Script/RiotAccountSwitcher` and submitted to SignPath (`signpath/github-action-submit-signing-request`) for signing.
- **Privacy:** This application runs locally and does not send user credentials, session tokens, or telemetry to any external servers.
- **Maintainers / Approvers:** Repository maintainers under `Lumi-Script` review changes and approve release signing requests.
