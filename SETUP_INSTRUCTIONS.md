# ShadowNotes MongoDB Connection Setup

## Issues Fixed

✅ **MongoDB Connection**: Fixed connection initialization with environment variables  
✅ **API URL**: Updated Chrome extension to use configurable backend URL  
✅ **Database Initialization**: Proper singleton pattern and error handling  
✅ **Health Check**: Added endpoint to verify backend status  

## Setup Instructions

### 1. Backend Setup

1. **Navigate to backend directory:**
   ```bash
   cd shadownotes/backend/my-backend
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Create environment file:**
   ```bash
   cp .env.local.example .env.local
   ```

4. **Configure your MongoDB connection in `.env.local`:**
   ```env
   MONGODB_URI=mongodb+srv://your-username:your-password@your-cluster.mongodb.net/
   DB_NAME=shadownotes
   CLERK_SECRET_KEY=your_clerk_secret_key
   GOOGLE_API_KEY=your_google_api_key
   ```

5. **Replace the old files with fixed versions:**
   ```bash
   # Replace mongodb.js with the fixed version
   mv src/lib/mongodb-fixed.js src/lib/mongodb.js
   
   # Replace db-config.js with the fixed version  
   mv src/lib/db-config-fixed.js src/lib/db-config.js
   ```

6. **Start the backend:**
   ```bash
   npm run dev
   ```

### 2. Chrome Extension Setup

1. **Navigate to extension directory:**
   ```bash
   cd shadownotes/frontend/shadow-notes
   ```

2. **Create environment file:**
   ```bash
   cp .env.example .env
   ```

3. **Configure API URL in `.env`:**
   ```env
   # For local development
   PLASMO_PUBLIC_API_URL=http://localhost:3000/api
   
   # For production (replace with your deployed backend URL)
   # PLASMO_PUBLIC_API_URL=https://your-backend.vercel.app/api
   ```

4. **Replace the mongoService with fixed version:**
   ```bash
   mv utils/mongoService-fixed.ts utils/mongoService.ts
   ```

5. **Install dependencies and build:**
   ```bash
   npm install
   npm run build
   ```

### 3. Test the Connection

1. **Check backend health:**
   ```bash
   curl http://localhost:3000/api/health
   ```

2. **Load extension in Chrome:**
   - Open Chrome and go to `chrome://extensions/`
   - Enable "Developer mode"
   - Click "Load unpacked" and select `build/chrome-mv3-dev`

3. **Test note creation:**
   - Visit any webpage
   - Use the extension to create a note
   - Check the backend logs for database operations

## MongoDB Atlas Setup (if needed)

1. **Create MongoDB Atlas account** at https://cloud.mongodb.com
2. **Create a new cluster**
3. **Create database user** with read/write permissions
4. **Whitelist your IP address** (or use 0.0.0.0/0 for development)
5. **Get connection string** and add to `.env.local`

## Troubleshooting

### Connection Issues
- Verify MongoDB URI is correct
- Check network connectivity
- Ensure database user has proper permissions

### Extension Issues  
- Check browser console for errors
- Verify API URL in extension environment
- Test health endpoint directly

### Backend Issues
- Check server logs for detailed error messages
- Verify all environment variables are set
- Test database connection independently

## Key Changes Made

1. **MongoDB Connection**: Added environment variable support and better error handling
2. **Database Config**: Fixed singleton pattern and proper initialization
3. **Extension Service**: Updated to use configurable API URL
4. **Health Check**: Added endpoint for connection verification
5. **Error Handling**: Improved logging and graceful failure handling

The MongoDB backend should now properly connect to your database and work with the Chrome extension!