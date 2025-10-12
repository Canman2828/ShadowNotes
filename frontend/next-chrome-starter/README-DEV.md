# ShadowNotes Extension Development

## Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Build the extension:**
   ```bash
   npm run build
   ```

3. **Load in Chrome:**
   - Open Chrome and go to `chrome://extensions/`
   - Enable "Developer mode" (top right toggle)
   - Click "Load unpacked" and select the `out` directory

## Development Workflow

### Option 1: Auto-rebuild on changes (Recommended)
```bash
npm run dev:extension
```
This will:
- Build the extension initially
- Watch for file changes
- Auto-rebuild when you make changes
- You just need to reload the extension in Chrome

### Option 2: Manual build
```bash
npm run build
```
Run this command each time you make changes.

## File Structure

```
├── components/          # React components
├── pages/              # Next.js pages  
├── public/             # Extension files
│   ├── manifest.json   # Extension manifest
│   ├── background.js   # Background script
│   ├── content.js      # Content script
│   └── icons/          # Extension icons
├── styles/             # CSS styles
├── utils/              # Utility functions
└── out/                # Built extension (load this in Chrome)
```

## Features Implemented

✅ **Public/Private Notes**
- 🔒 Private notes stored locally
- 🌐 Public notes stored in MongoDB
- 🎛️ Toggle visibility controls

✅ **Visual Distinction**
- Different colors for public vs private highlights
- Badges and icons to identify note types

✅ **Context Menu Options**
- Right-click → "Save as Private Shadow Note"
- Right-click → "Save as Public Shadow Note"

✅ **Keyboard Shortcut**
- Ctrl+Shift+S (Mac: Cmd+Shift+S) - saves as private

## MongoDB Setup

To enable public notes, replace the API URL in these files:
- `utils/mongoService.js`
- `public/content.js`
- `components/Index/index.js`

Change `https://your-mongodb-api.herokuapp.com/api` to your actual MongoDB API endpoint.

## Troubleshooting

- **Extension not loading?** Make sure you're loading the `out` directory, not the root
- **Changes not showing?** Reload the extension in Chrome after rebuilding
- **MongoDB errors?** Public notes will fallback to private storage automatically