const mongodb = require('./mongodb');

/**
 * Database configuration and initialization
 */
class DatabaseConfig {
  constructor() {
    this.connectionString = process.env.MONGODB_URI || 'mongodb+srv://username:password@cluster.mongodb.net/';
    this.databaseName = process.env.DB_NAME || 'shadownotes';
  }

  /**
   * Initialize database connection
   * @returns {Promise<void>}
   */
  async initialize() {
    try {
      await mongodb.connect(this.connectionString, this.databaseName);
      
      // Create indexes for common collections
      await this.createIndexes();
      
      console.log('Database initialized successfully');
    } catch (error) {
      console.error('Failed to initialize database:', error);
      throw error;
    }
  }

  /**
   * Create indexes for application collections
   * @returns {Promise<void>}
   */
  async createIndexes() {
    try {
      // Example indexes for a notes application
      await mongodb.createIndexes('notes', [
        { key: { userId: 1 } },
        { key: { createdAt: -1 } },
        { key: { title: 'text', content: 'text' } }, // Text search index
        { key: { tags: 1 } },
        { key: { isDeleted: 1, createdAt: -1 } }
      ]);

      await mongodb.createIndexes('users', [
        { key: { email: 1 }, unique: true },
        { key: { username: 1 }, unique: true },
        { key: { createdAt: -1 } }
      ]);

      await mongodb.createIndexes('sessions', [
        { key: { sessionId: 1 }, unique: true },
        { key: { userId: 1 } },
        { key: { expiresAt: 1 }, expireAfterSeconds: 0 } // TTL index
      ]);

    } catch (error) {
      console.error('Error creating indexes:', error);
      // Don't throw here as indexes might already exist
    }
  }

  /**
   * Get database instance
   * @returns {Db} MongoDB database instance
   */
  getDatabase() {
    return mongodb.getDb();
  }

  /**
   * Get a specific collection
   * @param {string} collectionName - Name of the collection
   * @returns {Collection} MongoDB collection instance
   */
  getCollection(collectionName) {
    return mongodb.getCollection(collectionName);
  }
}

module.exports = new DatabaseConfig();