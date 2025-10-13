import mongoInstance from './mongodb-fixed.js';

class DatabaseConfig {
  constructor() {
    this.mongodb = mongoInstance; // Use the singleton instance
    this.isInitialized = false;
  }

  /**
   * Initialize database connection and create indexes
   */
  async initialize() {
    // Only initialize once
    if (this.isInitialized) {
      console.log('[DB-CONFIG] Database already initialized, skipping');
      return;
    }

    try {
      console.log('[DB-CONFIG] Initializing database connection');
      await this.mongodb.connect();
      
      console.log('[DB-CONFIG] Creating indexes');
      await this.createIndexes();
      
      this.isInitialized = true;
      console.log('[DB-CONFIG] ✅ Database initialized successfully');
    } catch (error) {
      console.error('[DB-CONFIG] ❌ Database initialization failed:', error);
      throw error;
    }
  }

  /**
   * Create indexes for collections
   */
  async createIndexes() {
    try {
      // Notes collection indexes
      await this.createCollectionIndexes('notes', [
        // URL index for faster lookups
        { key: { url: 1 }, name: 'url_1' },
        
        // User ID index for user-specific queries
        { key: { userId: 1 }, name: 'userId_1' },
        
        // Compound index for URL + userId queries
        { key: { url: 1, userId: 1 }, name: 'url_userId_1' },
        
        // Created at index for sorting
        { key: { createdAt: -1 }, name: 'createdAt_-1' },
        
        // Vector search index (if using vector search)
        // Uncomment if you need this:
        // { key: { vector: '2dsphere' }, name: 'vector_2dsphere' },
      ]);

      console.log('[DB-CONFIG] ✅ All indexes created successfully');
    } catch (error) {
      console.error('[DB-CONFIG] ❌ Error creating indexes:', error);
      // Don't throw - indexes might already exist, which is fine
    }
  }

  /**
   * Create indexes for a specific collection
   * Handles existing index conflicts gracefully
   */
  async createCollectionIndexes(collectionName, indexes) {
    try {
      const collection = this.getCollection(collectionName);
      
      // Create indexes one by one to handle conflicts better
      for (const index of indexes) {
        try {
          await collection.createIndex(index.key, { 
            name: index.name,
            background: true // Create in background to avoid blocking
          });
          console.log(`[DB-CONFIG] ✅ Created index ${index.name} on ${collectionName}`);
        } catch (error) {
          // If index already exists with same spec, that's fine
          if (error.code === 85 || error.codeName === 'IndexOptionsConflict') {
            console.log(`[DB-CONFIG] ℹ️ Index ${index.name} already exists on ${collectionName}`);
          } else if (error.code === 86 || error.codeName === 'IndexKeySpecsConflict') {
            console.log(`[DB-CONFIG] ℹ️ Similar index already exists on ${collectionName}`);
          } else {
            console.warn(`[DB-CONFIG] ⚠️ Could not create index ${index.name} on ${collectionName}:`, error.message);
          }
        }
      }
    } catch (error) {
      console.error(`[DB-CONFIG] Error creating indexes for ${collectionName}:`, error);
      // Don't throw - let the app continue even if indexes fail
    }
  }

  /**
   * Get a collection from the database
   */
  getCollection(collectionName) {
    if (!this.mongodb.isConnectedToDb()) {
      throw new Error('Database not initialized. Call initialize() first.');
    }
    return this.mongodb.getCollection(collectionName);
  }

  /**
   * Close database connection
   */
  async close() {
    console.log('[DB-CONFIG] Closing database connection');
    this.isInitialized = false;
    await this.mongodb.disconnect();
  }

  /**
   * Get database statistics
   */
  async getStats() {
    if (!this.mongodb.isConnectedToDb()) {
      throw new Error('Database not initialized');
    }
    return await this.mongodb.getDb().stats();
  }
}

// Export singleton instance
const dbConfig = new DatabaseConfig();
export default dbConfig;