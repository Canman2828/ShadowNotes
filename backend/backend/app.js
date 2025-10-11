require('dotenv').config(); // Load environment variables from .env file
import { initialize } from './lib/db-config';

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
    
    // Your application logic here
    // For example, start Express server, set up routes, etc.
    
  } catch (error) {
    console.error('❌ Failed to start application:', error);
    process.exit(1);
  }
}

// Start the application
if (require.main === module) {
  startApp();
}

export default { startApp };