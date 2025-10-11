# Testing Guide for ShadowNotes Backend

## Overview

The backend uses Jest for testing with node-mocks-http for API endpoint testing. Tests are organized in the `tests/` directory with separate folders for different components.

## Test Structure

```
tests/
├── setup.js                    # Jest setup and configuration
├── api/
│   ├── notes.test.js           # Unit tests for Notes API
│   └── notes.integration.test.js # Integration tests
└── lib/
    ├── db-config.test.js       # Database configuration tests
    └── mongodb.test.js         # MongoDB utility tests
```

## Running Tests

### Install Dependencies

```bash
npm install
```

### Run All Tests

```bash
npm test
```

### Run Tests in Watch Mode

```bash
npm run test:watch
```

### Run Tests with Coverage

```bash
npm run test:coverage
```

### Run Specific Test Files

```bash
# Run only API tests
npm test -- tests/api/

# Run only unit tests (exclude integration)
npm test -- --testPathIgnorePatterns=integration

# Run specific test file
npm test -- tests/api/notes.test.js
```

## Test Types

### Unit Tests

- **Location**: `tests/api/notes.test.js`, `tests/lib/`
- **Purpose**: Test individual functions and components in isolation
- **Mocking**: Database connections and external dependencies are mocked
- **Speed**: Fast execution

### Integration Tests

- **Location**: `tests/api/notes.integration.test.js`
- **Purpose**: Test full API flows with real database connections
- **Requirements**: Requires test database configuration
- **Speed**: Slower execution

## Test Database Setup

### For Integration Tests

1. Copy the test environment example:

   ```bash
   cp test.env.example .env.test
   ```

2. Update `.env.test` with your test database credentials:

   ```env
   MONGODB_URI=mongodb://localhost:27017
   DB_NAME=shadownotes_test
   ```

3. Integration tests will be skipped if no valid database is configured

### Using MongoDB Atlas for Testing

```env
MONGODB_URI=mongodb+srv://testuser:testpass@testcluster.mongodb.net/
DB_NAME=shadownotes_test
```

## Test Coverage

### Coverage Reports

- **Text**: Displayed in terminal
- **HTML**: Generated in `coverage/lcov-report/index.html`
- **LCOV**: Generated in `coverage/lcov.info`

### Coverage Thresholds

- Branches: 80%
- Functions: 80%
- Lines: 80%
- Statements: 80%

### Viewing Coverage

```bash
# Generate and view HTML coverage report
npm run test:coverage
open coverage/lcov-report/index.html
```

## Writing Tests

### API Endpoint Tests

```javascript
const { createMocks } = require("node-mocks-http");
const handler = require("../../pages/api/notes");

describe("API Endpoint", () => {
  it("should handle POST requests", async () => {
    const { req, res } = createMocks({
      method: "POST",
      body: {
        /* test data */
      },
      headers: {
        /* test headers */
      },
    });

    await handler(req, res);

    expect(res._getStatusCode()).toBe(201);
    const data = JSON.parse(res._getData());
    expect(data.success).toBe(true);
  });
});
```

### Database Tests

```javascript
const dbConfig = require("../../lib/db-config");

// Mock external dependencies
jest.mock("../../lib/mongodb");

describe("Database Configuration", () => {
  it("should initialize successfully", async () => {
    await dbConfig.initialize();
    expect(/* assertions */);
  });
});
```

## Test Utilities

### Mocking

- **Database**: MongoDB connections are mocked in unit tests
- **Console**: Console methods are mocked to reduce test noise
- **Environment**: Test environment variables are set in setup

### Test Data

- Use consistent test data across tests
- Clean up test data in integration tests
- Use descriptive test URLs and content

## Debugging Tests

### Running Single Tests

```bash
# Run single test file
npm test -- tests/api/notes.test.js

# Run single test case
npm test -- --testNamePattern="should create note"
```

### Debug Mode

```bash
# Run with Node.js debugger
node --inspect-brk node_modules/.bin/jest --runInBand
```

### Verbose Output

```bash
# Show detailed test output
npm test -- --verbose
```

## Continuous Integration

### GitHub Actions / GitLab CI

```yaml
test:
  script:
    - npm install
    - npm run test:coverage
  coverage: '/Lines\s*:\s*(\d+\.\d+)%/'
```

### Pre-commit Hooks

Consider adding tests to pre-commit hooks:

```bash
# Run tests before commit
npm test
```

## Best Practices

### Test Organization

- Group related tests in `describe` blocks
- Use descriptive test names
- Follow AAA pattern (Arrange, Act, Assert)

### Mocking Strategy

- Mock external dependencies in unit tests
- Use real connections in integration tests
- Mock at the module boundary

### Test Data

- Use factories for consistent test data
- Clean up after integration tests
- Use unique identifiers to avoid conflicts

### Assertions

- Test both success and error cases
- Verify response structure and content
- Check side effects (database changes, etc.)

## Troubleshooting

### Common Issues

1. **Database Connection**: Ensure test database is running
2. **Environment Variables**: Check `.env.test` configuration
3. **Module Imports**: Verify correct import paths
4. **Async Tests**: Use proper async/await patterns

### Test Failures

- Check mock configurations
- Verify test data setup
- Review error messages and stack traces
- Run tests individually to isolate issues
