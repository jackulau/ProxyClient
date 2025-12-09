<p align="center">
  <img src="public/logo.svg" alt="ProxyClient Logo" width="120" height="120">
</p>

<h1 align="center">ProxyClient</h1>

<p align="center">
  A fast, modern desktop application for testing and managing proxy servers.
</p>

## Features

- **Bulk Import** - Import proxies from text, CSV, or JSON files
- **Proxy Testing** - Test proxies with configurable timeout and concurrency settings
- **Real-time Stats** - View working, slow, and failed proxy counts at a glance
- **Export Options** - Export tested proxies in multiple formats
- **Dark/Light Mode** - Toggle between dark and light themes
- **Cross-platform** - Works on Windows, macOS, and Linux

## Tech Stack

- [Tauri](https://tauri.app/) - Desktop application framework
- [React 19](https://react.dev/) - UI library
- [TypeScript](https://www.typescriptlang.org/) - Type safety
- [Tailwind CSS](https://tailwindcss.com/) - Styling
- [Vite](https://vitejs.dev/) - Build tool

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18+)
- [Rust](https://www.rust-lang.org/tools/install)

### Installation

```bash
# Install dependencies
npm install

# Run in development mode
npm run tauri dev

# Build for production
npm run tauri build
```

## Usage

1. Import your proxies using the import section (paste text, or load CSV/JSON files)
2. Configure test settings (timeout, concurrency)
3. Click "Start Test" to begin testing proxies
4. View results in real-time with stats and status indicators
5. Export working proxies in your preferred format

## License

MIT
