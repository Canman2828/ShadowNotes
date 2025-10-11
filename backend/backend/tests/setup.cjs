// Jest setup file
require('dotenv').config({ path: '.env.test' });

// Mock console methods to reduce noise in tests
global.console = {
  ...console,
  log: jest.fn(),
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
};

// Set test environment variables
process.env.NODE_ENV = 'test';
// Don't override MONGODB_URI if it's already set
if (!process.env.MONGODB_URI) {
  process.env.MONGODB_URI = 'mongodb+srv://username:password@cluster.mongodb.net/';
}
if (!process.env.DB_NAME) {
  process.env.DB_NAME = 'shadownotes_test';
}

// Global test timeout
jest.setTimeout(30000);

// Clean up after each test
afterEach(() => {
  jest.clearAllMocks();
});