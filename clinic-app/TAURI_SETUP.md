# Physio Groups Desktop App with Tauri

Your Physio Groups app is now configured as a Tauri desktop application!

## Quick Start

### Development
```bash
npm run tauri:dev
```
This starts the Tauri development window with hot-reload support. It will:
- Start your Vite dev server automatically
- Open the app in a native window
- Support hot module replacement as you edit code

### Production Build
```bash
npm run tauri:build
```
This creates optimized binaries and installers for macOS, Windows, and Linux.

## What's Changed

- **`src-tauri/`**: Rust backend for the desktop wrapper
- **`src-tauri/tauri.conf.json`**: Configuration for the Tauri app
  - Window size: 1200x800 (resizable)
  - Dev server: http://localhost:5173
  - Frontend dist: `../dist` (Vite build output)
- **`package.json`**: New Tauri npm scripts added

## Prerequisites

For Tauri development, you may need:
- **macOS**: Xcode Command Line Tools
  ```bash
  xcode-select --install
  ```
- **Windows**: Microsoft Visual C++ Build Tools or Visual Studio
- **Linux**: Build essentials and webkit2gtk libraries

Tauri will check your environment when you first run `npm run tauri:dev`.

## How It Works

1. When you run `npm run tauri:dev`:
   - The `beforeDevCommand` script (`npm run dev`) starts your Vite dev server
   - Tauri opens a native window and connects to `http://localhost:5173`
   - Your app runs in a WebView with full OS integration

2. When you run `npm run tauri:build`:
   - The `beforeBuildCommand` script (`npm run build`) builds your Vite app
   - Tauri compiles the Rust backend
   - Platform-specific bundles are created in `src-tauri/target/release/bundle/`

## localStorage and Data

Your app's localStorage-based database will work seamlessly in the Tauri WebView. Data is persisted locally on the user's machine.

## Advanced Commands

```bash
# Information about your environment
npm run tauri -- info

# Add a Tauri plugin
npm run tauri -- add plugin-name

# View all Tauri commands
npm run tauri -- --help
```

## Customization

Edit `src-tauri/tauri.conf.json` to customize:
- Window title, width, height
- App identifier (`com.tauri.dev` → your domain)
- Product version
- Bundling options (icons, platforms)
- Security settings (if needed)

Refer to the [Tauri Config documentation](https://tauri.app/v1/api/config/) for all options.
