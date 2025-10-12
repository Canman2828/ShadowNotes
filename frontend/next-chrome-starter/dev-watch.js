// Development watcher for Chrome extension
const chokidar = require('chokidar');
const { exec } = require('child_process');
const path = require('path');

console.log('🚀 Starting ShadowNotes Extension Development Watcher...');
console.log('📁 Load the extension from the "out" directory in Chrome');
console.log('🔄 Watching for changes in components, pages, public, styles, and utils...');

// Initial build
console.log('🔨 Running initial build...');
exec('npm run build', (error, stdout, stderr) => {
 if (error) {
  console.error('❌ Initial build failed:', error);
  return;
 }
 console.log('✅ Initial build complete!');
 console.log('👀 Watching for changes...');
});

// Watch for changes
const watcher = chokidar.watch([
 'components/**/*',
 'pages/**/*', 
 'public/**/*',
 'styles/**/*',
 'utils/**/*'
], {
 ignored: [
  '**/node_modules/**',
  '**/out/**',
  '**/.git/**',
  '**/.next/**'
 ],
 persistent: true,
 ignoreInitial: true
});

let buildTimeout;

watcher.on('change', (filePath) => {
 console.log(`📝 File changed: ${filePath}`);
 
 // Debounce builds to avoid multiple rapid rebuilds
 clearTimeout(buildTimeout);
 buildTimeout = setTimeout(() => {
  console.log('🔨 Rebuilding extension...');
  
  exec('npm run build', (error, stdout, stderr) => {
   if (error) {
    console.error('❌ Build failed:', error);
    return;
   }
   console.log('✅ Extension rebuilt successfully!');
   console.log('🔄 Reload the extension in Chrome to see changes');
  });
 }, 500); // Wait 500ms before rebuilding
});

watcher.on('add', (filePath) => {
 console.log(`➕ File added: ${filePath}`);
});

watcher.on('unlink', (filePath) => {
 console.log(`➖ File removed: ${filePath}`);
});

// Handle process termination
process.on('SIGINT', () => {
 console.log('\n👋 Stopping development watcher...');
 watcher.close();
 process.exit(0);
});

console.log('\n💡 Tips:');
console.log('  • Make changes to your files and they will auto-rebuild');
console.log('  • After rebuild, click the reload button in Chrome Extensions');
console.log('  • Press Ctrl+C to stop watching');