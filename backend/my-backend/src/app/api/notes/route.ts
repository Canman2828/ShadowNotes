import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { MongoClient, ObjectId } from 'mongodb';
import { GoogleGenerativeAI } from '@google/generative-ai';

const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/';
const client = new MongoClient(uri);
let isConnected = false;

async function connectToDatabase() {
  if (!isConnected) {
    await client.connect();
    isConnected = true;
    console.log('Connected to MongoDB');
  }
  return client.db('shadownotes');
}

/**
 * Generate embeddings using Google's Gemini API
 * @param text - The text to generate embeddings for
 * @returns Promise<number[]> - Array of embedding values
 */
async function GetEmbeddings(text: string): Promise<number[]> {
  try {
    const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY!);
    const model = genAI.getGenerativeModel({ model: 'text-embedding-004'});
    
    const result = await model.embedContent(text);
    const embedding = result.embedding;
    
    return embedding.values;
  } catch (error) {
    console.error('Error generating embeddings:', error);
    throw new Error('Failed to generate embeddings');
  }
}

/**
 * TypeScript interfaces
 */
interface NoteDocument {
  _id: ObjectId;
  url: string;
  text: string;
  highlightedText: string;
  isPublic: boolean;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
  vector?: number[];
}

interface CleanNote {
  _id: string;
  url: string;
  text: string;
  isPublic: boolean;
  highlightedText: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * CORS headers configuration
 */
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '86400',
};

/**
 * Handle OPTIONS requests for CORS preflight
 */
export async function OPTIONS() {
  console.log('[OPTIONS] CORS preflight request received');
  return NextResponse.json({}, { headers: corsHeaders });
}

/**
 * Handle GET requests - Fetch notes for a URL
 */
export async function GET(request: NextRequest) {
  const requestId = Date.now();
  console.log(`[GET:${requestId}] Starting request`);

  try {
    // Get URL parameter from search params
    const searchParams = request.nextUrl.searchParams;
    const url = searchParams.get('url');
    console.log(`[GET:${requestId}] URL parameter: ${url?.substring(0, 50)}...`);

    // Validate required query parameter
    if (!url) {
      console.warn(`[GET:${requestId}] Validation failed - missing url parameter`);
      return NextResponse.json(
        {
          error: 'Missing required parameter',
          message: 'url query parameter is required',
        },
        { status: 400, headers: corsHeaders }
      );
    }

    // Get authenticated user
    console.log(`[GET:${requestId}] Authenticating user`);
    let { userId } = await auth();

    // If no userId from auth(), try Bearer token (for extensions)
    if (!userId) {
      const authHeader = request.headers.get('authorization');
      if (authHeader?.startsWith('Bearer ')) {
        try {
          const token = authHeader.substring(7);
          const { verifyToken } = await import('@clerk/backend');
          const verifiedToken = await verifyToken(token, {
            secretKey: process.env.CLERK_SECRET_KEY,
          });
          userId = verifiedToken.sub;
          console.log(`[GET:${requestId}] User authenticated via Bearer token: ${userId}`);
        } catch (error) {
          console.error(`[GET:${requestId}] Bearer token verification failed:`, error);
        }
      }
    } else {
      console.log(`[GET:${requestId}] User authenticated via session: ${userId}`);
    }

    if (!userId) {
      console.warn(`[GET:${requestId}] Authentication failed - no user found`);
      return NextResponse.json(
        {
          error: 'Unauthorized',
          message: 'Authentication required',
        },
        { status: 401, headers: corsHeaders }
      );
    }

    // Connect to database
    let db;
    try {
      console.log(`[GET:${requestId}] Connecting to database`);
      db = await connectToDatabase();
      console.log(`[GET:${requestId}] Database connected`);
    } catch (dbError) {
      console.error(`[GET:${requestId}] Database connection failed:`, dbError);
      return NextResponse.json(
        {
          error: 'Database connection failed',
          message: 'Unable to connect to database',
        },
        { status: 503, headers: corsHeaders }
      );
    }

    // Get notes collection
    const notesCollection = db.collection('notes');

    // Build query to fetch user's notes for this URL
    const query = {
      url: url.trim(),
    };
    console.log(`[GET:${requestId}] Query:`, query);

    // Fetch notes from database
    console.log(`[GET:${requestId}] Fetching notes from database`);
    const notes = await notesCollection
      .find(query)
      .sort({ createdAt: -1 })
      .toArray() as NoteDocument[];

    console.log(`[GET:${requestId}] Found ${notes.length} note(s)`);

    // Clean up response - don't expose sensitive data
    const cleanNotes: CleanNote[] = notes.map((note) => ({
      _id: note._id.toString(),
      url: note.url,
      text: note.text,
      isPublic: note.isPublic,
      highlightedText: note.highlightedText,
      createdAt: note.createdAt,
      updatedAt: note.updatedAt,
    }));

    console.log(`[GET:${requestId}] ✓ Sending ${cleanNotes.length} note(s)`);
    return NextResponse.json(cleanNotes, { headers: corsHeaders });
  } catch (error) {
    console.error(`[GET:${requestId}] ✗ Unhandled error:`, error);
    return NextResponse.json(
      {
        error: 'Internal server error',
        message: 'Failed to fetch notes',
        details:
          process.env.NODE_ENV === 'development'
            ? (error as Error).message
            : undefined,
      },
      { status: 500, headers: corsHeaders }
    );
  }
}

/**
 * Handle POST requests - Create or update a note
 */
export async function POST(request: NextRequest) {
  const requestId = Date.now();
  console.log(`[POST:${requestId}] Starting request`);

  try {
    // Parse request body
    const body = await request.json();
    const { url, text, isPublic, highlightedText, id } = body;

    console.log(`[POST:${requestId}] Request body:`, {
      url: url?.substring(0, 50) + '...',
      textLength: text?.length,
      highlightedTextLength: highlightedText?.length,
      isPublic,
      noteId: id || 'NEW',
    });

    // Validate required fields
    if (!url || !text || !highlightedText) {
      console.warn(`[POST:${requestId}] Validation failed - missing required fields`);
      return NextResponse.json(
        {
          error: 'Missing required fields',
          message: 'url, text, and highlightedText are required',
        },
        { status: 400, headers: corsHeaders }
      );
    }

    // Validate isPublic field
    if (typeof isPublic !== 'boolean') {
      console.warn(
        `[POST:${requestId}] Validation failed - isPublic must be boolean, got: ${typeof isPublic}`
      );
      return NextResponse.json(
        {
          error: 'Invalid isPublic field',
          message: 'isPublic must be a boolean value',
        },
        { status: 400, headers: corsHeaders }
      );
    }

    // Get authenticated user
    console.log(`[POST:${requestId}] Authenticating user`);
    let { userId } = await auth();

    // If no userId from auth(), try Bearer token (for extensions)
    if (!userId) {
      const authHeader = request.headers.get('authorization');
      if (authHeader?.startsWith('Bearer ')) {
        try {
          const token = authHeader.substring(7);
          const { verifyToken } = await import('@clerk/backend');
          const verifiedToken = await verifyToken(token, {
            secretKey: process.env.CLERK_SECRET_KEY,
          });
          userId = verifiedToken.sub;
          console.log(`[POST:${requestId}] User authenticated via Bearer token: ${userId}`);
        } catch (error) {
          console.error(`[POST:${requestId}] Bearer token verification failed:`, error);
        }
      }
    } else {
      console.log(`[POST:${requestId}] User authenticated via session: ${userId}`);
    }

    if (!userId) {
      console.warn(`[POST:${requestId}] Authentication failed - no user found`);
      return NextResponse.json(
        {
          error: 'Unauthorized',
          message: 'Authentication required to create notes',
        },
        { status: 401, headers: corsHeaders }
      );
    }

    // Connect to database
    let db;
    try {
      console.log(`[POST:${requestId}] Connecting to database`);
      db = await connectToDatabase();
      console.log(`[POST:${requestId}] Database connected`);
    } catch (dbError) {
      console.error(`[POST:${requestId}] Database connection failed:`, dbError);
      return NextResponse.json(
        {
          error: 'Database connection failed',
          message: 'Unable to connect to database',
        },
        { status: 503, headers: corsHeaders }
      );
    }

    // Get notes collection
    const notesCollection = db.collection('notes');

    if (id) {
      // UPDATE EXISTING NOTE
      console.log(`[POST:${requestId}] Updating note: ${id}`);

      let noteId;
      try {
        noteId = new ObjectId(id);
      } catch (error) {
        console.warn(`[POST:${requestId}] Invalid ObjectId: ${id}`);
        return NextResponse.json(
          {
            error: 'Invalid note ID',
            message: 'The provided note ID is not valid',
          },
          { status: 400, headers: corsHeaders }
        );
      }

      const existingNote = await notesCollection.findOne({ _id: noteId }) as NoteDocument | null;

      if (!existingNote) {
        console.warn(`[POST:${requestId}] Note not found: ${id}`);
        return NextResponse.json(
          {
            error: 'Note not found',
            message: 'No note found with the provided ID',
          },
          { status: 404, headers: corsHeaders }
        );
      }

      console.log(
        `[POST:${requestId}] Found note, checking permissions (owner: ${existingNote.userId})`
      );

      // Check if user owns the note
      if (existingNote.userId !== userId) {
        console.warn(
          `[POST:${requestId}] Permission denied - user ${userId} cannot update note owned by ${existingNote.userId}`
        );
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'You do not have permission to update this note',
          },
          { status: 403, headers: corsHeaders }
        );
      }

      console.log(`[POST:${requestId}] Generating embeddings for updated note`);
      const vector = await GetEmbeddings(text.trim());

      // Update the existing note
      const updatedNote = {
        url: url.trim(),
        text: text.trim(),
        highlightedText: highlightedText.trim(),
        isPublic: isPublic,
        updatedAt: new Date(),
        vector: vector,
      };

      console.log(`[POST:${requestId}] Updating note in database`);
      const updateResult = await notesCollection.updateOne(
        { _id: noteId },
        { $set: updatedNote }
      );

      if (updateResult.modifiedCount === 0) {
        console.error(`[POST:${requestId}] Update failed - no documents modified`);
        return NextResponse.json(
          {
            error: 'Update failed',
            message: 'Failed to update the note',
          },
          { status: 500, headers: corsHeaders }
        );
      }

      console.log(`[POST:${requestId}] ✓ Note updated successfully`);
      return NextResponse.json(
        {
          success: true,
          message: 'Note updated successfully',
          noteId: noteId.toString(),
          note: {
            _id: noteId.toString(),
            url: updatedNote.url,
            text: updatedNote.text,
            highlightedText: updatedNote.highlightedText,
            isPublic: updatedNote.isPublic,
            userId: existingNote.userId,
            createdAt: existingNote.createdAt,
            updatedAt: updatedNote.updatedAt,
          },
        },
        { status: 200, headers: corsHeaders }
      );
    } else {
      // CREATE NEW NOTE
      console.log(`[POST:${requestId}] Creating new note`);

      console.log(`[POST:${requestId}] Generating embeddings`);
      const vector = await GetEmbeddings(text.trim());

      // Create new note document with user information
      const newNote = {
        url: url.trim(),
        text: text.trim(),
        highlightedText: highlightedText.trim(),
        isPublic: isPublic,
        userId: userId,
        createdAt: new Date(),
        updatedAt: new Date(),
        vector: vector,
      };

      console.log(`[POST:${requestId}] Inserting note into database`);
      const result = await notesCollection.insertOne(newNote);

      console.log(
        `[POST:${requestId}] ✓ Note created successfully with ID: ${result.insertedId}`
      );
      return NextResponse.json(
        {
          success: true,
          message: 'Note created successfully',
          noteId: result.insertedId.toString(),
          note: {
            _id: result.insertedId.toString(),
            url: newNote.url,
            text: newNote.text,
            highlightedText: newNote.highlightedText,
            isPublic: newNote.isPublic,
            userId: newNote.userId,
            createdAt: newNote.createdAt,
            updatedAt: newNote.updatedAt,
          },
        },
        { status: 201, headers: corsHeaders }
      );
    }
  } catch (error) {
    console.error(`[POST:${requestId}] ✗ Unhandled error:`, error);
    return NextResponse.json(
      {
        error: 'Internal server error',
        message: 'Failed to process note',
        details:
          process.env.NODE_ENV === 'development'
            ? (error as Error).message
            : undefined,
      },
      { status: 500, headers: corsHeaders }
    );
  }
}
