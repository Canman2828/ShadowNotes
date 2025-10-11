# MongoDB Atlas Setup Guide

## Quick Setup for MongoDB Atlas

Since you're using MongoDB Atlas (`mongodb+srv://`), here's how to set up your connection:

### 1. Create your .env file

```bash
# In the backend directory, create .env file:
cp .env.example .env
```

### 2. Update your .env file

Replace the placeholder with your actual MongoDB Atlas connection string:

```env
# Your MongoDB Atlas connection string
MONGODB_URI=mongodb+srv://your-username:your-password@your-cluster.mongodb.net/
DB_NAME=shadownotes
```

### 3. Get your connection string from MongoDB Atlas

1. Go to your MongoDB Atlas dashboard
2. Click "Connect" on your cluster
3. Choose "Connect your application"
4. Copy the connection string
5. Replace `<username>` and `<password>` with your actual credentials

### Example connection string format

```
mongodb+srv://myuser:mypassword@cluster0.abc123.mongodb.net/
```

### 4. Test the connection

Run the example to test your connection:

```bash
npm run example
```

### 5. Start your application

```bash
npm start
```

## Important Notes for MongoDB Atlas

- **Security**: Your connection string contains credentials, never commit it to git
- **IP Whitelist**: Make sure your IP address is whitelisted in Atlas
- **Database User**: Ensure your database user has proper permissions
- **Network Access**: Check that network access is configured correctly

## Troubleshooting

### Common Issues:

1. **Authentication failed**: Check username/password in connection string
2. **Connection timeout**: Check IP whitelist in Atlas
3. **Database not found**: The database will be created automatically when you first write data
4. **SSL/TLS errors**: MongoDB Atlas requires SSL, which is handled automatically with mongodb+srv://

### Testing Connection:

```javascript
// Quick test in Node.js
const mongodb = require("./lib/mongodb");

async function testConnection() {
  try {
    await mongodb.connect(process.env.MONGODB_URI, process.env.DB_NAME);
    console.log("✅ Connected to MongoDB Atlas!");

    const pingResult = await mongodb.ping();
    console.log("✅ Ping successful:", pingResult);

    await mongodb.disconnect();
  } catch (error) {
    console.error("❌ Connection failed:", error.message);
  }
}

testConnection();
```
