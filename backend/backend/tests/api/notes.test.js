// Mock the database configuration - MUST be at the top for Jest hoisting
jest.mock('../../lib/db-config.js', () => ({
  default: {
    initialize: jest.fn(),
    getCollection: jest.fn(),
  }
}));

import { createMocks } from 'node-mocks-http';
import handler from '../../pages/api/notes.js';
import dbConfig from '../../lib/db-config.js';

// Get references to the mocked functions
const mockInitialize = dbConfig.default.initialize;
const mockGetCollection = dbConfig.default.getCollection;

describe('/api/notes', () => {
  let mockCollection;
  let mockToArray;
  let mockSort;
  let mockFind;

  beforeEach(() => {
    // Reset all mocks
    jest.clearAllMocks();

    // Create properly chained mocks
    mockToArray = jest.fn();
    mockSort = jest.fn(() => ({
      toArray: mockToArray,
    }));
    mockFind = jest.fn(() => ({
      sort: mockSort,
    }));

    // Create mock collection
    mockCollection = {
      insertOne: jest.fn(),
      find: mockFind,
    };

    // Setup database mocks
    mockInitialize.mockResolvedValue();
    mockGetCollection.mockReturnValue(mockCollection);
  });

  describe('CORS Headers', () => {
    it('should set proper CORS headers for OPTIONS request', async () => {
      const { req, res } = createMocks({
        method: 'OPTIONS',
      });

      await handler(req, res);

      expect(res.getHeader('Access-Control-Allow-Origin')).toBe('*');
      expect(res.getHeader('Access-Control-Allow-Methods')).toBe('GET, POST, OPTIONS');
      expect(res.getHeader('Access-Control-Allow-Headers')).toContain('Content-Type');
      expect(res.getHeader('Access-Control-Allow-Headers')).toContain('Authorization');
      expect(res.getHeader('Access-Control-Allow-Headers')).toContain('X-User-Token');
      expect(res.getHeader('Access-Control-Allow-Headers')).toContain('X-User-ID');
      expect(res._getStatusCode()).toBe(200);
    });

    it('should set CORS headers for all request methods', async () => {
      const { req, res } = createMocks({
        method: 'GET',
        query: { url: 'https://example.com' },
      });

      mockToArray.mockResolvedValue([]);

      await handler(req, res);

      expect(res.getHeader('Access-Control-Allow-Origin')).toBe('*');
      expect(res.getHeader('Access-Control-Allow-Methods')).toBe('GET, POST, OPTIONS');
    });
  });

  describe('POST /api/notes', () => {
    const validNoteData = {
      url: 'https://example.com',
      text: 'Test note content',
      isPublic: true,
    };

    it('should create a note successfully without authentication', async () => {
      const { req, res } = createMocks({
        method: 'POST',
        body: validNoteData,
      });

      const mockInsertResult = {
        insertedId: 'mock-object-id',
      };
      mockCollection.insertOne.mockResolvedValue(mockInsertResult);

      await handler(req, res);

      expect(res._getStatusCode()).toBe(201);
      const responseData = JSON.parse(res._getData());
      expect(responseData.success).toBe(true);
      expect(responseData.message).toBe('Note created successfully');
      expect(responseData.noteId).toBe('mock-object-id');
      expect(responseData.note.url).toBe(validNoteData.url);
      expect(responseData.note.text).toBe(validNoteData.text);
      expect(responseData.note.isPublic).toBe(validNoteData.isPublic);
      expect(responseData.note.userId).toBeNull();
    });

    it('should create a note with user authentication', async () => {
      const { req, res } = createMocks({
        method: 'POST',
        headers: {
          'authorization': 'Bearer **********',
          'x-user-id': 'user123',
        },
        body: validNoteData,
      });

      const mockInsertResult = {
        insertedId: 'mock-object-id',
      };
      mockCollection.insertOne.mockResolvedValue(mockInsertResult);

      await handler(req, res);

      expect(res._getStatusCode()).toBe(201);
      const responseData = JSON.parse(res._getData());
      expect(responseData.note.userId).toBe('user123');
      expect(mockCollection.insertOne).toHaveBeenCalledWith(
        expect.objectContaining({
          url: validNoteData.url,
          text: validNoteData.text,
          isPublic: validNoteData.isPublic,
          userId: 'user123',
          userToken: '**********',
        })
      );
    });

    it('should return 400 for missing url', async () => {
      const { req, res } = createMocks({
        method: 'POST',
        body: {
          text: 'Test note content',
          isPublic: true,
        },
      });

      await handler(req, res);

      expect(res._getStatusCode()).toBe(400);
      const responseData = JSON.parse(res._getData());
      expect(responseData.error).toBe('Missing required fields');
      expect(responseData.message).toBe('Both url and text are required');
    });

    it('should return 400 for missing text', async () => {
      const { req, res } = createMocks({
        method: 'POST',
        body: {
          url: 'https://example.com',
          isPublic: true,
        },
      });

      await handler(req, res);

      expect(res._getStatusCode()).toBe(400);
      const responseData = JSON.parse(res._getData());
      expect(responseData.error).toBe('Missing required fields');
    });

    it('should return 400 for invalid isPublic field', async () => {
      const { req, res } = createMocks({
        method: 'POST',
        body: {
          url: 'https://example.com',
          text: 'Test note content',
          isPublic: 'not-a-boolean',
        },
      });

      await handler(req, res);

      expect(res._getStatusCode()).toBe(400);
      const responseData = JSON.parse(res._getData());
      expect(responseData.error).toBe('Invalid isPublic field');
    });

    it('should handle database connection errors', async () => {
      const { req, res } = createMocks({
        method: 'POST',
        body: validNoteData,
      });

      mockInitialize.mockRejectedValue(new Error('Database connection failed'));

      await handler(req, res);

      expect(res._getStatusCode()).toBe(503);
      const responseData = JSON.parse(res._getData());
      expect(responseData.error).toBe('Database connection failed');
    });

    it('should handle database insertion errors', async () => {
      const { req, res } = createMocks({
        method: 'POST',
        body: validNoteData,
      });

      mockCollection.insertOne.mockRejectedValue(new Error('Insert failed'));

      await handler(req, res);

      expect(res._getStatusCode()).toBe(500);
      const responseData = JSON.parse(res._getData());
      expect(responseData.error).toBe('Internal server error');
    });
  });

  describe('GET /api/notes', () => {
    const mockNotes = [
      {
        _id: 'note1',
        url: 'https://example.com',
        text: 'Public note',
        isPublic: true,
        userId: 'user456',
        createdAt: new Date('2024-01-01'),
        updatedAt: new Date('2024-01-01'),
      },
      {
        _id: 'note2',
        url: 'https://example.com',
        text: 'Private note',
        isPublic: false,
        userId: 'user123',
        createdAt: new Date('2024-01-02'),
        updatedAt: new Date('2024-01-02'),
      },
    ];

    it('should fetch public notes for anonymous users', async () => {
      const { req, res } = createMocks({
        method: 'GET',
        query: { url: 'https://example.com' },
      });

      const publicNotes = mockNotes.filter(note => note.isPublic);
      mockToArray.mockResolvedValue(publicNotes);

      await handler(req, res);

      expect(res._getStatusCode()).toBe(200);
      const responseData = JSON.parse(res._getData());
      expect(Array.isArray(responseData)).toBe(true);
      expect(responseData).toHaveLength(1);
      expect(responseData[0].isPublic).toBe(true);
      expect(responseData[0].isOwn).toBe(false);

      // Verify the query was called correctly for anonymous users
      expect(mockFind).toHaveBeenCalledWith({
        url: 'https://example.com',
        isPublic: true,
      });
    });

    it('should fetch public notes and own notes for authenticated users', async () => {
      const { req, res } = createMocks({
        method: 'GET',
        query: { url: 'https://example.com' },
        headers: {
          'x-user-id': 'user123',
        },
      });

      mockToArray.mockResolvedValue(mockNotes);

      await handler(req, res);

      expect(res._getStatusCode()).toBe(200);
      const responseData = JSON.parse(res._getData());
      expect(Array.isArray(responseData)).toBe(true);
      expect(responseData).toHaveLength(2);

      // Check that isOwn flag is set correctly
      const ownNote = responseData.find(note => note.userId === 'user123');
      const otherNote = responseData.find(note => note.userId === 'user456');
      expect(ownNote.isOwn).toBe(true);
      expect(otherNote.isOwn).toBe(false);

      // Verify the query was called correctly for authenticated users
      expect(mockFind).toHaveBeenCalledWith({
        url: 'https://example.com',
        $or: [
          { isPublic: true },
          { userId: 'user123' },
        ],
      });
    });

    it('should return 400 for missing url parameter', async () => {
      const { req, res } = createMocks({
        method: 'GET',
        query: {},
      });

      await handler(req, res);

      expect(res._getStatusCode()).toBe(400);
      const responseData = JSON.parse(res._getData());
      expect(responseData.error).toBe('Missing required parameter');
      expect(responseData.message).toBe('url query parameter is required');
    });

    it('should handle database connection errors', async () => {
      const { req, res } = createMocks({
        method: 'GET',
        query: { url: 'https://example.com' },
      });

      mockInitialize.mockRejectedValue(new Error('Database connection failed'));

      await handler(req, res);

      expect(res._getStatusCode()).toBe(503);
      const responseData = JSON.parse(res._getData());
      expect(responseData.error).toBe('Database connection failed');
    });

    it('should handle database query errors', async () => {
      const { req, res } = createMocks({
        method: 'GET',
        query: { url: 'https://example.com' },
      });

      mockToArray.mockRejectedValue(new Error('Query failed'));

      await handler(req, res);

      expect(res._getStatusCode()).toBe(500);
      const responseData = JSON.parse(res._getData());
      expect(responseData.error).toBe('Internal server error');
    });

    it('should handle different authentication header formats', async () => {
      const testCases = [
        {
          headers: { 'authorization': 'Bearer token123', 'x-user-id': 'user1' },
          expectedUserId: 'user1',
        },
        {
          headers: { 'x-user-token': 'token456', 'x-user-id': 'user2' },
          expectedUserId: 'user2',
        },
      ];

      for (const testCase of testCases) {
        const { req, res } = createMocks({
          method: 'GET',
          query: { url: 'https://example.com' },
          headers: testCase.headers,
        });

        mockToArray.mockResolvedValue([]);

        await handler(req, res);

        expect(mockFind).toHaveBeenCalledWith({
          url: 'https://example.com',
          $or: [
            { isPublic: true },
            { userId: testCase.expectedUserId },
          ],
        });
      }
    });
  });

  describe('Unsupported Methods', () => {
    it('should return 405 for unsupported HTTP methods', async () => {
      const unsupportedMethods = ['PUT', 'DELETE', 'PATCH'];

      for (const method of unsupportedMethods) {
        const { req, res } = createMocks({ method });

        await handler(req, res);

        expect(res._getStatusCode()).toBe(405);
        const responseData = JSON.parse(res._getData());
        expect(responseData.error).toBe('Method not allowed');
        expect(responseData.message).toBe(`HTTP method ${method} is not supported`);
      }
    });
  });

  describe('Authentication Helper', () => {
    it('should extract user information from various header combinations', async () => {
      const testCases = [
        {
          name: 'Authorization header only',
          headers: { 'authorization': 'Bearer token123' },
          expectedAuth: false, // No user ID provided
        },
        {
          name: 'User ID only',
          headers: { 'x-user-id': 'user123' },
          expectedAuth: true,
          expectedUserId: 'user123',
        },
        {
          name: 'Both Authorization and User ID',
          headers: {
            'authorization': 'Bearer token123',
            'x-user-id': 'user123',
          },
          expectedAuth: true,
          expectedUserId: 'user123',
        },
        {
          name: 'User token and User ID',
          headers: {
            'x-user-token': 'token456',
            'x-user-id': 'user456',
          },
          expectedAuth: true,
          expectedUserId: 'user456',
        },
      ];

      for (const testCase of testCases) {
        const { req, res } = createMocks({
          method: 'POST',
          headers: testCase.headers,
          body: {
            url: 'https://example.com',
            text: 'Test note',
            isPublic: true,
          },
        });

        mockCollection.insertOne.mockResolvedValue({ insertedId: 'test-id' });

        await handler(req, res);

        const responseData = JSON.parse(res._getData());
        if (testCase.expectedAuth) {
          expect(responseData.note.userId).toBe(testCase.expectedUserId);
        } else {
          expect(responseData.note.userId).toBeNull();
        }
      }
    });
  });
});