# KeycapHero
Opus 5.5 vibe coded Guitar Hero inspired rhythm game with automatic charting and guitar tab charting support

## Play in your browser (no download)

**[Play Keycap Hero](https://ixr230014.github.io/KeycapHero/)** in Chrome or Edge on desktop. Multiplayer works from the link too: open "Play together", host a room and send friends the 4-letter code.

## Download (Windows 10/11, 64-bit)

**[KeycapHero-v1.0-multiplayer-prerelease-lite-r2-win64.zip](https://github.com/ixr230014/KeycapHero/raw/main/releases/KeycapHero-v1.0-multiplayer-prerelease-lite-r2-win64.zip)** (21 MB, v1.0 multiplayer pre-release, lite r2)

1. Unzip and run `KeycapHero.exe`. No install.
2. The game opens in its own Microsoft Edge app window (Chrome is used if Edge is missing). The exe is a small local server with the game built in. It listens only on your PC and quits when you close the window.
3. The exe is unsigned, so Windows SmartScreen may warn. Click "More info", then "Run anyway".

**Play with friends:** open "Play together" on the main menu. The host creates a room and shares the 4-letter code. The song streams to friends, so they don't need the mp3. Each player picks their own part and difficulty. Offline practice against bots is in the same panel.

Settings, the song library and caches are stored in `%LOCALAPPDATA%\KeycapHero`.

Online play hasn't been tested on every home network yet. If you can't connect with a friend, please open an issue.

SHA-256 of the zip: `838d91761fee5505b2679fdb6f2251cb42a4bbd74ac5bf6f97fa4c914f672c8d`

## Source

The game source is split into modules under `src/` and built with `python3 tools/build.py` (see CLAUDE.md).
