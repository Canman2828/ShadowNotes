import dbConfig from './db-config.js';

/**
 * Initialize database connection for the application
 * This should be called once when the application starts
 */
export async function initializeDatabase() {
  try {
    console.log('🚀 Initializing ShadowNotes database...');
    await dbConfig.initialize();
    console.log('✅ Database initialization complete');
    return true;
  } catch (error) {
    console.error('❌ Database initialization failed:', error);
    throw error;
  }
}

/**
 * Get database statistics and connection info
 */
export async function getDatabaseInfo() {
  try {
    if (!dbConfig.isInitialized) {
      return { status: 'not_initialized' };
    }

    const stats = await dbConfig.getStats();
    return {
      status: 'connected',
      database: stats.db,
      collections: stats.collections,
      dataSize: stats.dataSize,
      indexSize: stats.indexSize,
    };
  } catch (error) {
    console.error('Error getting database info:', error);
    return { status: 'error', error: error.message };
  }
}

export default dbConfig;