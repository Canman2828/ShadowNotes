# Notes API Documentation with User Authentication

## Overview

The Notes API provides endpoints to create and retrieve notes associated with specific URLs with user authentication support. Users can see public notes and their own notes (both public and private). This API is designed to work with browser extensions and supports CORS for cross-origin requests.

## Authentication

The API supports user authentication through HTTP headers:

### Authentication Headers

- `Authorization: Bearer <token>` - OAuth bearer token
- `X-User-Token: <token>` - Alternative user token header
- `X-User-ID: <user-id>` - User identifier

### Authentication Behavior

- **Authenticated users**: Can see public notes + their own notes (public and private)
- **Anonymous users**: Can only see public notes
- **Note creation**: Notes are automatically associated with the authenticated user

## API Endpoint

`/api/notes`

## Supported Methods

### POST - Create a new note

Creates a new note and saves it to the MongoDB database. If user is authenticated, the note is associated with their user ID.

**Request Headers:**

```
Content-Type: application/json
Authorization: Bearer <oauth-token>  (optional)
X-User-ID: <user-id>                (optional)
```

**Request Body:**

```json
{
  "url": "https://example.com",
  "text": "This is my note content",
  "isPublic": true
}
```

**Required Fields:**

- `url` (string): The URL this note is associated with
- `text` (string): The content of the note
- `isPublic` (Boolean): Whether the note should be publicly visible

**Response (201 Created):**

```json
{
  "success": true,
  "message": "Note created successfully",
  "noteId": "ObjectId",
  "note": {
    "_id": "ObjectId",
    "url": "https://example.com",
    "text": "This is my note content",
    "isPublic": true,
    "userId": "user123",
    "createdAt": "2024-01-01T00:00:00.000Z",
    "updatedAt": "2024-01-01T00:00:00.000Z"
  }
}
```

### GET - Retrieve notes for a URL

Fetches notes associated with a specific URL. Returns public notes for everyone, plus user's own notes if authenticated.

**Request Headers:**

```
Authorization: Bearer <oauth-token>  (optional)
X-User-ID: <user-id>                (optional)
```

**Query Parameters:**

- `url` (required): The URL to fetch notes for

**Example Request:**

```
GET /api/notes?url=https://example.com
Authorization: Bearer oauth-token-123
X-User-ID: user456
```

**Response (200 OK):**

```json
[
  {
    "_id": "ObjectId",
    "url": "https://example.com",
    "text": "Public note from another user",
    "isPublic": true,
    "userId": "user789",
    "isOwn": false,
    "createdAt": "2024-01-01T00:00:00.000Z",
    "updatedAt": "2024-01-01T00:00:00.000Z"
  },
  {
    "_id": "ObjectId",
    "url": "https://example.com",
    "text": "My private note",
    "isPublic": false,
    "userId": "user456",
    "isOwn": true,
    "createdAt": "2024-01-01T01:00:00.000Z",
    "updatedAt": "2024-01-01T01:00:00.000Z"
  }
]
```

**Response Fields:**

- `isOwn` (Boolean): Indicates if the note belongs to the authenticated user

## CORS Support

The API includes CORS headers to allow browser extensions and web applications to make cross-origin requests:

- `Access-Control-Allow-Origin: *`
- `Access-Control-Allow-Methods: GET, POST, OPTIONS`
- `Access-Control-Allow-Headers: Content-Type, Authorization, X-User-Token, X-User-ID`

## Usage Examples

### JavaScript/Fetch API with Authentication

```javascript
// Create a note with authentication
const createNote = async (url, text, isPublic, userToken, userId) => {
  const response = await fetch("/api/notes", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${userToken}`,
      "X-User-ID": userId,
    },
    body: JSON.stringify({ url, text, isPublic }),
  });
  return response.json();
};

// Get notes for a URL with authentication
const getNotes = async (url, userToken, userId) => {
  const response = await fetch(`/api/notes?url=${encodeURIComponent(url)}`, {
    headers: {
      Authorization: `Bearer ${userToken}`,
      "X-User-ID": userId,
    },
  });
  return response.json();
};

// Anonymous usage (public notes only)
const getPublicNotes = async (url) => {
  const response = await fetch(`/api/notes?url=${encodeURIComponent(url)}`);
  return response.json();
};
```

### Browser Extension with OAuth

```javascript
// From a browser extension content script
chrome.identity.getAuthToken({ interactive: true }, (token) => {
  chrome.runtime.sendMessage({
    action: "createNote",
    data: {
      url: window.location.href,
      text: "My note about this page",
      isPublic: true,
    },
    auth: {
      token: token,
      userId: "user123",
    },
  });
});
```

## Database Schema

Notes are stored in the `notes` collection with the following structure:

```javascript
{
  _id: ObjectId,
  url: String,        // The URL this note is associated with
  text: String,       // The note content
  isPublic: Boolean,  // Whether the note is publicly visible
  userId: String,     // ID of the user who created the note (null for anonymous)
  userToken: String,  // Reference to user's token (for validation)
  createdAt: Date,    // When the note was created
  updatedAt: Date     // When the note was last updated
}
```

## Indexes

The following indexes are automatically created for optimal performance:

- `{ url: 1 }` - For URL lookups
- `{ isPublic: 1 }` - For public/private filtering
- `{ userId: 1 }` - For user-specific queries
- `{ url: 1, isPublic: 1 }` - For public notes by URL
- `{ url: 1, userId: 1 }` - For user notes by URL
- `{ url: 1, isPublic: 1, userId: 1 }` - For mixed queries
- `{ createdAt: -1 }` - For sorting by creation date

## Testing

Run the authentication test file to verify the API is working correctly:

```bash
node test-api.mjs
```

This will test:

- Anonymous user access (public notes only)
- Authenticated user access (public + own notes)
- Note creation with user association
- CORS headers with authentication support
