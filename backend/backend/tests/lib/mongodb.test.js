import { MongoClient } from 'mongodb';
import mongodb from '../../lib/mongodb.js';

// Mock the MongoDB client
jest.mock('mongodb', () => ({
  MongoClient: jest.fn(),
}));

describe('MongoDB Utility', () => {
  let mockClient;
  let mockDb;
  let mockCollection;
  let mockAdmin;

  beforeEach(() => {
    jest.clearAllMocks();

    // Setup mocks
    mockCollection = {
      createIndexes: jest.fn(),
    };

    mockAdmin = {
      ping: jest.fn(),
    };

    mockDb = {
      collection: jest.fn().mockReturnValue(mockCollection),
      admin: jest.fn().mockReturnValue(mockAdmin),
    };

    mockClient = {
      connect: jest.fn(),
      close: jest.fn(),
      db: jest.fn().mockReturnValue(mockDb),
      startSession: jest.fn(),
    };

    MongoClient.mockImplementation(() => mockClient);

    // Reset the mongodb instance state
    mongodb.client = null;
    mongodb.db = null;
    mongodb.isConnected = false;
  });

  describe('connect()', () => {
    it('should connect to MongoDB successfully', async () => {
      mockClient.connect.mockResolvedValue();

      await mongodb.connect('mongodb://localhost:27017', 'test_db');

      expect(MongoClient).toHaveBeenCalledWith(
        'mongodb://localhost:27017',
        expect.objectContaining({
          maxPoolSize: 10,
          serverSelectionTimeoutMS: 5000,
          socketTimeoutMS: 45000,
        })
      );
      expect(mockClient.connect).toHaveBeenCalled();
      expect(mockClient.db).toHaveBeenCalledWith('test_db');
      expect(mongodb.isConnected).toBe(true);
    });

    it('should not reconnect if already connected', async () => {
      // First connection
      mockClient.connect.mockResolvedValue();
      await mongodb.connect('mongodb://localhost:27017', 'test_db');

      // Reset mock call count
      mockClient.connect.mockClear();

      // Second connection attempt
      await mongodb.connect('mongodb://localhost:27017', 'test_db');

      expect(mockClient.connect).not.toHaveBeenCalled();
    });

    it('should handle connection errors', async () => {
      const connectionError = new Error('Connection failed');
      mockClient.connect.mockRejectedValue(connectionError);

      await expect(
        mongodb.connect('mongodb://localhost:27017', 'test_db')
      ).rejects.toThrow('Connection failed');

      expect(mongodb.isConnected).toBe(false);
    });

    it('should merge custom options with defaults', async () => {
      mockClient.connect.mockResolvedValue();

      const customOptions = {
        maxPoolSize: 20,
        customOption: 'test',
      };

      await mongodb.connect('mongodb://localhost:27017', 'test_db', customOptions);

      expect(MongoClient).toHaveBeenCalledWith(
        'mongodb://localhost:27017',
        expect.objectContaining({
          maxPoolSize: 20, // Custom value should override default
          serverSelectionTimeoutMS: 5000, // Default value should remain
          customOption: 'test', // Custom option should be included
        })
      );
    });
  });

  describe('getDb()', () => {
    it('should return database instance when connected', async () => {
      mockClient.connect.mockResolvedValue();
      await mongodb.connect('mongodb://localhost:27017', 'test_db');

      const result = mongodb.getDb();

      expect(result).toBe(mockDb);
    });

    it('should throw error when not connected', () => {
      expect(() => mongodb.getDb()).toThrow('Database not connected. Call connect() first.');
    });
  });

  describe('getClient()', () => {
    it('should return client instance when connected', async () => {
      mockClient.connect.mockResolvedValue();
      await mongodb.connect('mongodb://localhost:27017', 'test_db');

      const result = mongodb.getClient();

      expect(result).toBe(mockClient);
    });

    it('should throw error when not connected', () => {
      expect(() => mongodb.getClient()).toThrow('Client not connected. Call connect() first.');
    });
  });

  describe('getCollection()', () => {
    it('should return collection instance when connected', async () => {
      mockClient.connect.mockResolvedValue();
      await mongodb.connect('mongodb://localhost:27017', 'test_db');

      const result = mongodb.getCollection('test_collection');

      expect(mockDb.collection).toHaveBeenCalledWith('test_collection');
      expect(result).toBe(mockCollection);
    });

    it('should throw error when not connected', () => {
      expect(() => mongodb.getCollection('test_collection')).toThrow(
        'Database not connected. Call connect() first.'
      );
    });
  });

  describe('isConnectedToDb()', () => {
    it('should return false when not connected', () => {
      expect(mongodb.isConnectedToDb()).toBe(false);
    });

    it('should return true when connected', async () => {
      mockClient.connect.mockResolvedValue();
      await mongodb.connect('mongodb://localhost:27017', 'test_db');

      expect(mongodb.isConnectedToDb()).toBe(true);
    });
  });

  describe('disconnect()', () => {
    it('should disconnect successfully when connected', async () => {
      mockClient.connect.mockResolvedValue();
      mockClient.close.mockResolvedValue();

      await mongodb.connect('mongodb://localhost:27017', 'test_db');
      await mongodb.disconnect();

      expect(mockClient.close).toHaveBeenCalled();
      expect(mongodb.isConnected).toBe(false);
      expect(mongodb.client).toBeNull();
      expect(mongodb.db).toBeNull();
    });

    it('should handle disconnect when not connected', async () => {
      await mongodb.disconnect();

      expect(mockClient.close).not.toHaveBeenCalled();
    });

    it('should handle disconnect errors', async () => {
      mockClient.connect.mockResolvedValue();
      mockClient.close.mockRejectedValue(new Error('Disconnect failed'));

      await mongodb.connect('mongodb://localhost:27017', 'test_db');

      await expect(mongodb.disconnect()).rejects.toThrow('Disconnect failed');
    });
  });

  describe('ping()', () => {
    it('should ping successfully when connected', async () => {
      mockClient.connect.mockResolvedValue();
      mockAdmin.ping.mockResolvedValue();

      await mongodb.connect('mongodb://localhost:27017', 'test_db');

      const result = await mongodb.ping();

      expect(mockAdmin.ping).toHaveBeenCalled();
      expect(result).toBe(true);
    });

    it('should return false when not connected', async () => {
      const result = await mongodb.ping();

      expect(result).toBe(false);
      expect(mockAdmin.ping).not.toHaveBeenCalled();
    });

    it('should return false when ping fails', async () => {
      mockClient.connect.mockResolvedValue();
      mockAdmin.ping.mockRejectedValue(new Error('Ping failed'));

      await mongodb.connect('mongodb://localhost:27017', 'test_db');

      const result = await mongodb.ping();

      expect(result).toBe(false);
    });
  });

  describe('createIndexes()', () => {
    it('should create indexes successfully', async () => {
      mockClient.connect.mockResolvedValue();
      mockCollection.createIndexes.mockResolvedValue();

      await mongodb.connect('mongodb://localhost:27017', 'test_db');

      const indexes = [
        { key: { field1: 1 } },
        { key: { field2: -1 } },
      ];

      await mongodb.createIndexes('test_collection', indexes);

      expect(mockDb.collection).toHaveBeenCalledWith('test_collection');
      expect(mockCollection.createIndexes).toHaveBeenCalledWith(indexes);
    });

    it('should handle index creation errors', async () => {
      mockClient.connect.mockResolvedValue();
      mockCollection.createIndexes.mockRejectedValue(new Error('Index creation failed'));

      await mongodb.connect('mongodb://localhost:27017', 'test_db');

      const indexes = [{ key: { field1: 1 } }];

      await expect(
        mongodb.createIndexes('test_collection', indexes)
      ).rejects.toThrow('Index creation failed');
    });
  });

  describe('startSession()', () => {
    it('should start a session successfully', async () => {
      const mockSession = { id: 'session-123' };
      mockClient.connect.mockResolvedValue();
      mockClient.startSession.mockReturnValue(mockSession);

      await mongodb.connect('mongodb://localhost:27017', 'test_db');

      const result = mongodb.startSession();

      expect(mockClient.startSession).toHaveBeenCalled();
      expect(result).toBe(mockSession);
    });

    it('should throw error when not connected', () => {
      expect(() => mongodb.startSession()).toThrow(
        'Client not connected. Call connect() first.'
      );
    });
  });
});