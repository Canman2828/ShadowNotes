import dotenv from "dotenv"; 
dotenv.config(); // Load environment variables from .env file
import { initialize } from './lib/db-config.js';
import { fileURLToPath } from 'url';

/**
 * Initialize the application and database
 */
async function startApp() {
  try {
    console.log('Starting ShadowNotes application...');
    
    // Initialize database connection
    await initialize();
    console.log('✅ Database connected successfully');
    console.log('🚀 ShadowNotes backend is ready!');
    console.log('📝 API endpoints available at:');
    console.log('   - POST /api/notes - Create a new note');
    console.log('   - GET /api/notes?url=<url> - Get notes for a URL');
    
  } catch (error) {
    console.error('❌ Failed to start application:', error);
    process.exit(1);
  }
}

// Start the application
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  startApp();
}

export default { startApp };