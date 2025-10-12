import dotenv from "dotenv";
dotenv.config(); // Load environment variables from .env file
import mongodb from "./mongodb.js";
import dbConfig from "./db-config.js";

/**
 * Example usage of the MongoDB utility
 */
async function exampleUsage() {
  try {
    // Initialize database connection
    await dbConfig.initialize();

    // Get collections
    const notesCollection = dbConfig.getCollection("notes");
    const usersCollection = dbConfig.getCollection("users");

    // Example: Create a user
    const newUser = {
      username: "john_doe",
      email: "john@example.com",
      createdAt: new Date(),
      isActive: true,
    };
    const userResult = await usersCollection.insertOne(newUser);
    console.log("User created:", userResult.insertedId);

    // Example: Create a note
    const newNote = {
      userId: userResult.insertedId,
      title: "My First Note",
      content: "This is the content of my first note.",
      tags: ["personal", "important"],
      createdAt: new Date(),
      updatedAt: new Date(),
      isDeleted: false,
    };
    const noteResult = await notesCollection.insertOne(newNote);
    console.log("Note created:", noteResult.insertedId);

    // Example: Find notes by user
    const userNotes = await notesCollection
      .find({
        userId: userResult.insertedId,
        isDeleted: false,
      })
      .toArray();
    console.log("User notes:", userNotes);

    // Example: Update a note
    await notesCollection.updateOne(
      { _id: noteResult.insertedId },
      {
        $set: {
          content: "Updated content",
          updatedAt: new Date(),
        },
      }
    );

    // Example: Search notes by text
    const searchResults = await notesCollection
      .find({
        $text: { $search: "first" },
      })
      .toArray();
    console.log("Search results:", searchResults);

    // Example: Using transactions
    const session = mongodb.startSession();
    try {
      await session.withTransaction(async () => {
        // Perform multiple operations in a transaction
        await notesCollection.updateOne(
          { _id: noteResult.insertedId },
          { $set: { isDeleted: true } },
          { session }
        );
        await usersCollection.updateOne(
          { _id: userResult.insertedId },
          { $inc: { noteCount: -1 } },
          { session }
        );
      });
      console.log("Transaction completed successfully");
    } finally {
      await session.endSession();
    }

    // Check connection status
    const isConnected = mongodb.isConnectedToDb();
    console.log("Is connected:", isConnected);

    // Ping database
    const pingResult = await mongodb.ping();
    console.log("Ping successful:", pingResult);
  } catch (error) {
    console.error("Example usage error:", error);
  } finally {
    // Clean up - disconnect from database
    await mongodb.disconnect();
  }
}

// Run example if this file is executed directly
import { fileURLToPath } from "url";
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  exampleUsage();
}

const exampleUsageModule = { exampleUsage };
export default exampleUsageModule;
