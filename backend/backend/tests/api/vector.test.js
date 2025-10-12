jest.mock('../../lib/db-config.js', () => ({
  default: {
    initialize: jest.fn(),
    getCollection: jest.fn(),
  }
}));
jest.mock('../../lib/vector-gen.js', () => ({
    __esModule: true,
    default: jest.fn(),
}));


import { createMocks } from 'node-mocks-http';
import handler from '../../pages/api/vector.js';
import dbConfig from '../../lib/db-config.js';
import GetEmbeddings from '../../lib/vector-gen.js';

const mockInitialize = dbConfig.default.initialize;
const mockGetCollection = dbConfig.default.getCollection;

describe('/api/vector', () => {
  let mockCollection;
  let mockToArray;
  let mockAggregate;

  beforeEach(() => {
    jest.clearAllMocks();

    mockToArray = jest.fn();
    mockAggregate = jest.fn(() => ({
      toArray: mockToArray,
    }));

    mockCollection = {
      aggregate: mockAggregate,
    };

    mockInitialize.mockResolvedValue();
    mockGetCollection.mockReturnValue(mockCollection);
    GetEmbeddings.mockResolvedValue([0.1, 0.2, 0.3]);
  });

  it('should return similar notes for a valid POST request', async () => {
    const { req, res } = createMocks({
      method: 'POST',
      body: { text: 'find similar notes' },
    });

    const mockSimilarNotes = [{ text: 'a similar note', score: 0.9 }];
    mockToArray.mockResolvedValue(mockSimilarNotes);

    await handler(req, res);

    expect(res._getStatusCode()).toBe(200);
    const responseData = JSON.parse(res._getData());
    expect(responseData).toEqual(mockSimilarNotes);
    expect(GetEmbeddings).toHaveBeenCalledWith('find similar notes');
    expect(mockAggregate).toHaveBeenCalled();
  });

  it('should return 400 if text is missing', async () => {
    const { req, res } = createMocks({
      method: 'POST',
      body: {},
    });

    await handler(req, res);

    expect(res._getStatusCode()).toBe(400);
    const responseData = JSON.parse(res._getData());
    expect(responseData.error).toBe('Missing required field');
  });

  it('should return 500 if GetEmbeddings fails', async () => {
    const { req, res } = createMocks({
      method: 'POST',
      body: { text: 'test' },
    });

    GetEmbeddings.mockRejectedValue(new Error('Embedding failed'));

    await handler(req, res);

    expect(res._getStatusCode()).toBe(500);
  });

  it('should return 503 if database connection fails', async () => {
      const { req, res } = createMocks({
        method: 'POST',
        body: { text: 'test' },
      });

      mockInitialize.mockRejectedValue(new Error('DB connection failed'));

      await handler(req, res);

      expect(res._getStatusCode()).toBe(503);
  });

  it('should return 500 if database aggregation fails', async () => {
      const { req, res } = createMocks({
        method: 'POST',
        body: { text: 'test' },
      });

      mockToArray.mockRejectedValue(new Error('Aggregation failed'));

      await handler(req, res);

      expect(res._getStatusCode()).toBe(500);
  });

  it('should handle OPTIONS request for CORS', async () => {
      const { req, res } = createMocks({
        method: 'OPTIONS',
      });

      await handler(req, res);

      expect(res._getStatusCode()).toBe(200);
      expect(res.getHeader('Access-Control-Allow-Origin')).toBe('*');
  });

  it('should return 405 for unsupported methods', async () => {
      const { req, res } = createMocks({
        method: 'GET',
      });

      await handler(req, res);

      expect(res._getStatusCode()).toBe(405);
  });
});
