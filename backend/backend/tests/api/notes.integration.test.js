import { createMocks } from 'node-mocks-http';
import handler from '../../pages/api/notes.js';

// This is an integration test that uses a real database connection
// Make sure to set up a test database before running these tests

describe('Notes API Integration Tests', () => {
  // Skip these tests if no test database is configured
  const skipIntegration = !process.env.MONGODB_URI || process.env.MONGODB_URI.includes('username:password');

  beforeAll(() => {
    if (skipIntegration) {
      console.log('Skipping integration tests - no test database configured');
    }
  });

  describe('Full API Flow', () => {
    let createdNoteId;

    it('should create and retrieve notes in a full flow', async () => {
      if (skipIntegration) return;

      // Step 1: Create a note
      const { req: createReq, res: createRes } = createMocks({
        method: 'POST',
        headers: {
          'x-user-id': 'integration-test-user',
          'authorization': 'Bearer integration-test-token',
        },
        body: {
          url: 'https://integration-test.com',
          text: 'This is an integration test note',
          isPublic: true,
        },
      });

      await handler(createReq, createRes);

      expect(createRes._getStatusCode()).toBe(201);
      const createResponse = JSON.parse(createRes._getData());
      expect(createResponse.success).toBe(true);
      expect(createResponse.noteId).toBeDefined();
      
      createdNoteId = createResponse.noteId;

      // Step 2: Retrieve the note as the same user
      const { req: getReq, res: getRes } = createMocks({
        method: 'GET',
        query: { url: 'https://integration-test.com' },
        headers: {
          'x-user-id': 'integration-test-user',
        },
      });

      await handler(getReq, getRes);

      expect(getRes._getStatusCode()).toBe(200);
      const getResponse = JSON.parse(getRes._getData());
      expect(Array.isArray(getResponse)).toBe(true);
      expect(getResponse.length).toBeGreaterThan(0);
      
      const createdNote = getResponse.find(note => note._id.toString() === createdNoteId.toString());
      expect(createdNote).toBeDefined();
      expect(createdNote.text).toBe('This is an integration test note');
      expect(createdNote.isOwn).toBe(true);

      // Step 3: Retrieve the note as a different user
      const { req: getOtherReq, res: getOtherRes } = createMocks({
        method: 'GET',
        query: { url: 'https://integration-test.com' },
        headers: {
          'x-user-id': 'different-user',
        },
      });

      await handler(getOtherReq, getOtherRes);

      expect(getOtherRes._getStatusCode()).toBe(200);
      const getOtherResponse = JSON.parse(getOtherRes._getData());
      
      const noteFromOtherUser = getOtherResponse.find(note => note._id.toString() === createdNoteId.toString());
      expect(noteFromOtherUser).toBeDefined();
      expect(noteFromOtherUser.isOwn).toBe(false);

      // Step 4: Retrieve the note as anonymous user
      const { req: getAnonReq, res: getAnonRes } = createMocks({
        method: 'GET',
        query: { url: 'https://integration-test.com' },
      });

      await handler(getAnonReq, getAnonRes);

      expect(getAnonRes._getStatusCode()).toBe(200);
      const getAnonResponse = JSON.parse(getAnonRes._getData());
      
      const noteFromAnon = getAnonResponse.find(note => note._id.toString() === createdNoteId.toString());
      expect(noteFromAnon).toBeDefined();
      expect(noteFromAnon.isOwn).toBe(false);
    });

    it('should handle private notes correctly', async () => {
      if (skipIntegration) return;

      // Create a private note
      const { req: createReq, res: createRes } = createMocks({
        method: 'POST',
        headers: {
          'x-user-id': 'private-test-user',
        },
        body: {
          url: 'https://private-test.com',
          text: 'This is a private note',
          isPublic: false,
        },
      });

      await handler(createReq, createRes);

      expect(createRes._getStatusCode()).toBe(201);
      const createResponse = JSON.parse(createRes._getData());
      const privateNoteId = createResponse.noteId;

      // Owner should see the private note
      const { req: getOwnerReq, res: getOwnerRes } = createMocks({
        method: 'GET',
        query: { url: 'https://private-test.com' },
        headers: {
          'x-user-id': 'private-test-user',
        },
      });

      await handler(getOwnerReq, getOwnerRes);

      expect(getOwnerRes._getStatusCode()).toBe(200);
      const ownerResponse = JSON.parse(getOwnerRes._getData());
      const privateNoteForOwner = ownerResponse.find(note => note._id.toString() === privateNoteId.toString());
      expect(privateNoteForOwner).toBeDefined();
      expect(privateNoteForOwner.isPublic).toBe(false);
      expect(privateNoteForOwner.isOwn).toBe(true);

      // Other users should NOT see the private note
      const { req: getOtherReq, res: getOtherRes } = createMocks({
        method: 'GET',
        query: { url: 'https://private-test.com' },
        headers: {
          'x-user-id': 'different-user',
        },
      });

      await handler(getOtherReq, getOtherRes);

      expect(getOtherRes._getStatusCode()).toBe(200);
      const otherResponse = JSON.parse(getOtherRes._getData());
      const privateNoteForOther = otherResponse.find(note => note._id.toString() === privateNoteId.toString());
      expect(privateNoteForOther).toBeUndefined();

      // Anonymous users should NOT see the private note
      const { req: getAnonReq, res: getAnonRes } = createMocks({
        method: 'GET',
        query: { url: 'https://private-test.com' },
      });

      await handler(getAnonReq, getAnonRes);

      expect(getAnonRes._getStatusCode()).toBe(200);
      const anonResponse = JSON.parse(getAnonRes._getData());
      const privateNoteForAnon = anonResponse.find(note => note._id.toString() === privateNoteId.toString());
      expect(privateNoteForAnon).toBeUndefined();
    });
  });

  describe('Database Connection', () => {
    it('should handle database connection gracefully', async () => {
      if (skipIntegration) return;

      const { req, res } = createMocks({
        method: 'GET',
        query: { url: 'https://connection-test.com' },
      });

      await handler(req, res);

      // Should not fail even if database needs to initialize
      expect(res._getStatusCode()).toBeLessThan(500);
    });
  });
});