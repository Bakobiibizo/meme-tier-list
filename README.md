# Meme Tier List

A desktop application for creating and managing meme tier lists with drag-and-drop functionality, image editing, and export capabilities.

![Meme Tier List Screenshot](docs/screenshot.png)

## Features

- **Import Images**: Add images from your computer, automatically cropped to squares
- **Image Slicing**: Slice large images into grids of cards with adjustable rows/columns and offset
- **Drag & Drop**: Easily organize cards between tiers with smooth transitions
- **Multi-Select**: Ctrl+Click to select multiple cards, right-click for context menu
- **Custom Tiers**: Add custom tier levels with custom colors, reorder with up/down buttons
- **Card Editor**: Double-click cards to add text overlays and draw on them
- **Save/Load**: Persist your tier lists in the validated, versioned `.tierlist` JSON format
- **Export**: Export your tier list as a PNG image

## Tech Stack

- **Frontend**: React 19 + TypeScript + TailwindCSS
- **Backend**: Rust (Tauri 2.0)
- **Drag & Drop**: @dnd-kit/core + @dnd-kit/sortable
- **Image Processing**: Rust `image` crate
- **Icons**: Lucide React

## Development

### Prerequisites

- [Node.js](https://nodejs.org/) (v18+)
- [Rust](https://rustup.rs/) (latest stable)
- Windows 10/11, macOS, or Linux (with the [Tauri system dependencies](https://v2.tauri.app/start/prerequisites/))

### Setup

```bash
# Install dependencies
npm install

# Run in development mode
npm run tauri dev
```

### Build

```bash
# Build for production (creates Windows installer)
npm run tauri build
```

Installers are written below `src-tauri/target/release/bundle/`. Tagged releases (`v1.2.3`) run cross-platform packaging and create a draft GitHub release.

## Quality and safety

```bash
npm test
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
```

Projects and imported images are treated as untrusted input. The app validates project structure and version, rejects duplicate or missing card references, limits projects to 100 MiB, imported files to 50 MiB/40 megapixels, and slicing to 400 cards. Images remain embedded in the project, so a `.tierlist` file is portable.

## Release signing

The release workflow builds Windows, macOS universal, and Linux packages. Unsigned packages work for local/testing distribution. Production releases should configure the relevant platform credentials and Tauri updater key in GitHub Actions secrets; Apple notarization uses the `APPLE_*` secrets shown in the workflow. Keep signing keys out of the repository and publish the generated draft only after installing and smoke-testing each artifact.

## Usage

1. **Import Images**: Click "Import" to add pictures to the card pool
2. **Slice Images**: Click "Slice" to cut a large image into a grid of cards
3. **Organize**: Drag cards from the pool to the appropriate tier
4. **Multi-Select**: Ctrl+Click to select multiple cards, then drag or delete together
5. **Edit Cards**: Double-click a card to add text or drawings
6. **Reorder Tiers**: Hover over tier label and use up/down arrows
7. **Add Tiers**: Click "Add Tier" to create custom tier levels
8. **Save**: Use Ctrl+S or click "Save" to save your tier list
9. **Export**: Click "Export" to save as a PNG image

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| Ctrl+N | New tier list |
| Ctrl+O | Open tier list |
| Ctrl+S | Save |
| Ctrl+Shift+S | Save As |
| Ctrl+A | Select all cards |
| Delete | Delete selected cards |
| Escape | Clear selection |

## License

MIT License - see [LICENSE](LICENSE) for details.
