const { MongoClient } = require('mongodb');


class MongoDB {
  constructor() {
    this.client = null;
    this.db = null;
    this.isConnected = false;
  }

  /**
   * Connect to MongoDB database
   * @param {string} uri - MongoDB connection string
   * @param {string} dbName - Database name
   * @param {Object} options - MongoDB client options
   * @returns {Promise<void>}
   */
  async connect(uri, dbName, options = {}) {
    try {
      if (this.isConnected) {
        console.log('Already connected to MongoDB');
        return;
      }

      // Default connection options
      const defaultOptions = {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
      };

      const clientOptions = { ...defaultOptions, ...options };

      this.client = new MongoClient(uri, clientOptions);
      await this.client.connect();
      
      this.db = this.client.db(dbName);
      this.isConnected = true;
      
      console.log(`Successfully connected to MongoDB database: ${dbName}`);
    } catch (error) {
      console.error('MongoDB connection error:', error);
      throw error;
    }
  }

  /**
   * Get database instance
   * @returns {Db} MongoDB database instance
   */
  getDb() {
    if (!this.isConnected || !this.db) {
      throw new Error('Database not connected. Call connect() first.');
    }
    return this.db;
  }

  /**
   * Get client instance
   * @returns {MongoClient} MongoDB client instance
   */
  getClient() {
    if (!this.isConnected || !this.client) {
      throw new Error('Client not connected. Call connect() first.');
    }
    return this.client;
  }

  /**
   * Get a collection
   * @param {string} collectionName - Name of the collection
   * @returns {Collection} MongoDB collection instance
   */
  getCollection(collectionName) {
    const db = this.getDb();
    return db.collection(collectionName);
  }

  /**
   * Check if connected to database
   * @returns {boolean} Connection status
   */
  isConnectedToDb() {
    return this.isConnected;
  }

  /**
   * Close database connection
   * @returns {Promise<void>}
   */
  async disconnect() {
    try {
      if (this.client && this.isConnected) {
        await this.client.close();
        this.client = null;
        this.db = null;
        this.isConnected = false;
        console.log('Disconnected from MongoDB');
      }
    } catch (error) {
      console.error('Error disconnecting from MongoDB:', error);
      throw error;
    }
  }

  /**
   * Ping the database to check connection
   * @returns {Promise<boolean>} True if ping successful
   */
  async ping() {
    try {
      if (!this.isConnected) {
        return false;
      }
      await this.db.admin().ping();
      return true;
    } catch (error) {
      console.error('MongoDB ping failed:', error);
      return false;
    }
  }

  /**
   * Create indexes for a collection
   * @param {string} collectionName - Name of the collection
   * @param {Array} indexes - Array of index specifications
   * @returns {Promise<void>}
   */
  async createIndexes(collectionName, indexes) {
    try {
      const collection = this.getCollection(collectionName);
      await collection.createIndexes(indexes);
      console.log(`Indexes created for collection: ${collectionName}`);
    } catch (error) {
      console.error(`Error creating indexes for ${collectionName}:`, error);
      throw error;
    }
  }

  /**
   * Start a transaction session
   * @returns {ClientSession} MongoDB session for transactions
   */
  startSession() {
    const client = this.getClient();
    return client.startSession();
  }
}

// Create a singleton instance
const mongoInstance = new MongoDB();

// Graceful shutdown handling
process.on('SIGINT', async () => {
  console.log('Received SIGINT, closing MongoDB connection...');
  await mongoInstance.disconnect();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('Received SIGTERM, closing MongoDB connection...');
  await mongoInstance.disconnect();
  process.exit(0);
});

module.exports = mongoInstance;