// Copy extension-specific files to out directory and ensure they're up to date

const fs = require('fs');
const path = require('path');

console.log('Copying extension files...');

// Files to copy from public to out directory
const filesToCopy = [
 'manifest.json',
 'background.js',
 'content.js',
 'inject.js'
];

// Copy files from public to out
filesToCopy.forEach(file => {
 const sourcePath = path.join('public', file);
 const destPath = path.join('out', file);
 
 if (fs.existsSync(sourcePath)) {
  fs.copyFileSync(sourcePath, destPath);
  console.log(`✓ Copied ${file}`);
 } else {
  console.warn(`⚠ Warning: ${file} not found in public directory`);
 }
});

// Copy utils directory if it exists
const utilsSourcePath = 'utils';
const utilsDestPath = path.join('out', 'utils');

if (fs.existsSync(utilsSourcePath)) {
 // Create utils directory in out if it doesn't exist
 if (!fs.existsSync(utilsDestPath)) {
  fs.mkdirSync(utilsDestPath, { recursive: true });
 }
 
 // Copy all files from utils
 const utilsFiles = fs.readdirSync(utilsSourcePath);
 utilsFiles.forEach(file => {
  const sourcePath = path.join(utilsSourcePath, file);
  const destPath = path.join(utilsDestPath, file);
  
  if (fs.statSync(sourcePath).isFile()) {
   fs.copyFileSync(sourcePath, destPath);
   console.log(`✓ Copied utils/${file}`);
  }
 });
}

// Copy icons directory if it exists
const iconsSourcePath = path.join('public', 'icons');
const iconsDestPath = path.join('out', 'icons');

if (fs.existsSync(iconsSourcePath)) {
 // Create icons directory in out if it doesn't exist
 if (!fs.existsSync(iconsDestPath)) {
  fs.mkdirSync(iconsDestPath, { recursive: true });
 }
 
 // Copy all files from icons
 const iconFiles = fs.readdirSync(iconsSourcePath);
 iconFiles.forEach(file => {
  const sourcePath = path.join(iconsSourcePath, file);
  const destPath = path.join(iconsDestPath, file);
  
  if (fs.statSync(sourcePath).isFile()) {
   fs.copyFileSync(sourcePath, destPath);
   console.log(`✓ Copied icons/${file}`);
  }
 });
}

console.log('✅ Extension files copied successfully!');
console.log('📁 Load the extension from the "out" directory in Chrome');
console.log('🔄 Run "npm run dev:extension" for auto-rebuild on changes');