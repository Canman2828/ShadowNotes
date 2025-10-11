import dbConfig from '../../lib/db-config.js';
import * as mongodb from '../../lib/mongodb.js';

// Mock the mongodb module
jest.mock('../../lib/mongodb.js', () => ({
  connect: jest.fn(),
  getDb: jest.fn(),
  getCollection: jest.fn(),
  createIndexes: jest.fn(),
}));

describe('Database Configuration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Reset environment variables
    delete process.env.MONGODB_URI;
    delete process.env.DB_NAME;
  });

  describe('Constructor', () => {
    it('should use default connection string and database name', () => {
      // Access the instance to trigger constructor
      expect(dbConfig.connectionString).toBe('mongodb+srv://username:password@cluster.mongodb.net/');
      expect(dbConfig.databaseName).toBe('shadownotes');
    });

    it('should use environment variables when provided', () => {
      process.env.MONGODB_URI = 'mongodb+srv://username:password@cluster.mongodb.net/';
      process.env.DB_NAME = 'test_db';
      
      // Since we're dealing with a singleton, we need to test the constructor logic differently
      // We'll create a new instance by accessing the constructor
      const DatabaseConfig = dbConfig.constructor;
      const testConfig = new DatabaseConfig();
      
      expect(testConfig.connectionString).toBe('mongodb+srv://username:password@cluster.mongodb.net/');
      expect(testConfig.databaseName).toBe('test_db');
    });
  });

  describe('initialize()', () => {
    it('should connect to database and create indexes successfully', async () => {
      mongodb.connect.mockResolvedValue();
      mongodb.createIndexes.mockResolvedValue();

      await dbConfig.initialize();

      expect(mongodb.connect).toHaveBeenCalledWith(
        dbConfig.connectionString,
        dbConfig.databaseName
      );
      expect(mongodb.createIndexes).toHaveBeenCalledTimes(3); // notes, users, sessions
    });

    it('should handle connection errors', async () => {
      const connectionError = new Error('Connection failed');
      mongodb.connect.mockRejectedValue(connectionError);

      await expect(dbConfig.initialize()).rejects.toThrow('Connection failed');
      expect(mongodb.connect).toHaveBeenCalled();
    });

    it('should continue even if index creation fails', async () => {
      mongodb.connect.mockResolvedValue();
      mongodb.createIndexes.mockRejectedValue(new Error('Index creation failed'));

      // Should not throw even if index creation fails
      await expect(dbConfig.initialize()).resolves.toBeUndefined();
      expect(mongodb.connect).toHaveBeenCalled();
    });
  });

  describe('createIndexes()', () => {
    beforeEach(() => {
      mongodb.connect.mockResolvedValue();
      mongodb.createIndexes.mockResolvedValue();
    });

    it('should create indexes for notes collection', async () => {
      await dbConfig.initialize();

      expect(mongodb.createIndexes).toHaveBeenCalledWith('notes', [
        { key: { url: 1 } },
        { key: { isPublic: 1 } },
        { key: { userId: 1 } },
        { key: { url: 1, isPublic: 1 } },
        { key: { url: 1, userId: 1 } },
        { key: { url: 1, isPublic: 1, userId: 1 } },
        { key: { createdAt: -1 } },
        { key: { text: 'text' } },
        { key: { updatedAt: -1 } }
      ]);
    });

    it('should create indexes for users collection', async () => {
      await dbConfig.initialize();

      expect(mongodb.createIndexes).toHaveBeenCalledWith('users', [
        { key: { email: 1 }, unique: true },
        { key: { username: 1 }, unique: true },
        { key: { oauthId: 1 }, unique: true },
        { key: { oauthProvider: 1 } },
        { key: { createdAt: -1 } }
      ]);
    });

    it('should create indexes for sessions collection', async () => {
      await dbConfig.initialize();

      expect(mongodb.createIndexes).toHaveBeenCalledWith('sessions', [
        { key: { sessionId: 1 }, unique: true },
        { key: { userId: 1 } },
        { key: { token: 1 } },
        { key: { expiresAt: 1 }, expireAfterSeconds: 0 }
      ]);
    });
  });

  describe('getDatabase()', () => {
    it('should return database instance from mongodb module', () => {
      const mockDb = { collection: jest.fn() };
      mongodb.getDb.mockReturnValue(mockDb);

      const result = dbConfig.getDatabase();

      expect(mongodb.getDb).toHaveBeenCalled();
      expect(result).toBe(mockDb);
    });
  });

  describe('getCollection()', () => {
    it('should return collection instance from mongodb module', () => {
      const mockCollection = { find: jest.fn(), insertOne: jest.fn() };
      mongodb.getCollection.mockReturnValue(mockCollection);

      const result = dbConfig.getCollection('test_collection');

      expect(mongodb.getCollection).toHaveBeenCalledWith('test_collection');
      expect(result).toBe(mockCollection);
    });
  });
});