#!/bin/bash

echo "🚀 ShadowNotes Extension - Quick Setup"
echo "======================================"

# Check if we're in the right directory
if [ ! -f "package.json" ]; then
    echo "❌ Please run this script from the next-chrome-starter directory"
    exit 1
fi

echo "📦 Installing dependencies..."
npm install

echo "🔨 Building extension..."
npm run build

echo ""
echo "✅ Setup complete!"
echo ""
echo "📋 Next steps:"
echo "1. Open Chrome and go to chrome://extensions/"
echo "2. Enable 'Developer mode' (toggle in top right)"
echo "3. Click 'Load unpacked' and select the 'out' directory"
echo ""
echo "🔄 For development with auto-rebuild:"
echo "   npm run dev:extension"
echo ""
echo "🔧 Manual rebuild:"
echo "   npm run build"
echo ""
echo "📁 Extension files are in the 'out' directory"