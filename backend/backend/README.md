# ShadowNotes Backend - MongoDB Setup

## MongoDB Connection Configuration

You can provide the MongoDB connection string in several ways:

### 1. Environment Variables (Recommended)

Create a `.env` file in the backend directory:

```bash
# Copy the example file
cp .env.example .env
```

Then edit `.env` with your MongoDB connection details:

```env
MONGODB_URI=mongodb://localhost:27017
DB_NAME=shadownotes
```

### 2. MongoDB Connection String Options

#### Local MongoDB

```env
MONGODB_URI=mongodb://localhost:27017
```

#### MongoDB with Authentication

```env
MONGODB_URI=mongodb://username:password@localhost:27017
```

#### MongoDB Atlas (Cloud)

```env
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/
```

#### MongoDB with Replica Set

```env
MONGODB_URI=mongodb://host1:27017,host2:27017,host3:27017/mydb?replicaSet=myReplicaSet
```

### 3. Direct Connection (for testing)

You can also connect directly in your code:

```javascript
const mongodb = require("./lib/mongodb");

// Connect directly
await mongodb.connect("mongodb://localhost:27017", "shadownotes");
```

## Usage Examples

### Basic Setup

```javascript
// app.js
require("dotenv").config();
const dbConfig = require("./lib/db-config");

async function startApp() {
  await dbConfig.initialize();
  console.log("Database connected!");
}

startApp();
```

### Using Collections

```javascript
const dbConfig = require("./lib/db-config");

// Get a collection
const notesCollection = dbConfig.getCollection("notes");

// Insert a document
await notesCollection.insertOne({
  title: "My Note",
  content: "Note content",
  createdAt: new Date(),
});

// Find documents
const notes = await notesCollection.find({}).toArray();
```

## Installation

1. Install dependencies:

```bash
npm install
```

2. Set up environment variables:

```bash
cp .env.example .env
# Edit .env with your MongoDB connection string
```

3. Start the application:

```bash
npm start
```

## Scripts

- `npm start` - Start the application
- `npm run dev` - Start in development mode
- `npm run example` - Run example usage

## MongoDB Setup

### Local MongoDB

1. Install MongoDB locally
2. Start MongoDB service
3. Use connection string: `mongodb://localhost:27017`

### MongoDB Atlas (Cloud)

1. Create account at [MongoDB Atlas](https://www.mongodb.com/atlas)
2. Create a cluster
3. Get connection string from Atlas dashboard
4. Replace `<username>`, `<password>`, and `<cluster>` in the connection string

## Security Notes

- Never commit `.env` files to version control
- Use strong passwords for MongoDB authentication
- Enable MongoDB authentication in production
- Use connection pooling (already configured in the utility)
- Consider using MongoDB Atlas for production deployments
