import mongodb from './mongodb.js';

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
      // Indexes for notes collection
      await mongodb.createIndexes('notes', [
        { key: { url: 1 } }, // Index for URL lookups
        { key: { isPublic: 1 } }, // Index for public/private filtering
        { key: { userId: 1 } }, // Index for user-specific queries
        { key: { url: 1, isPublic: 1 } }, // Compound index for public notes by URL
        { key: { url: 1, userId: 1 } }, // Compound index for user notes by URL
        { key: { url: 1, isPublic: 1, userId: 1 } }, // Compound index for mixed queries
        { key: { createdAt: -1 } }, // Index for sorting by creation date
        { key: { text: 'text' } }, // Text search index for note content
        { key: { updatedAt: -1 } } // Index for sorting by update date
      ]);

      // Indexes for users collection (for future OAuth integration)
      await mongodb.createIndexes('users', [
        { key: { email: 1 }, unique: true },
        { key: { username: 1 }, unique: true },
        { key: { oauthId: 1 }, unique: true }, // For OAuth provider ID
        { key: { oauthProvider: 1 } }, // For OAuth provider (google, github, etc.)
        { key: { createdAt: -1 } }
      ]);

      // Indexes for sessions/tokens collection (for OAuth token management)
      await mongodb.createIndexes('sessions', [
        { key: { sessionId: 1 }, unique: true },
        { key: { userId: 1 } },
        { key: { token: 1 } }, // For token lookups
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

const dbConfig = new DatabaseConfig();
export default dbConfig;