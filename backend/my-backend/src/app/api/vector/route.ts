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

interface VectorSearchResult {
  _id: string;
  text: string;
  url: string;
  createdAt: Date;
  score: number;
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
 * Get authenticated user with Bearer token fallback
 */
async function getAuthenticatedUser(request: NextRequest): Promise<string | null> {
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
      } catch (error) {
        console.error('Bearer token verification failed:', error);
      }
    }
  }

  return userId;
}

/**
 * Handle OPTIONS requests for CORS preflight
 */
export async function OPTIONS() {
  console.log('[OPTIONS] CORS preflight request received');
  return NextResponse.json({}, { headers: corsHeaders });
}

/**
 * Handle GET requests - Vector search for similar notes
 */
export async function GET(request: NextRequest) {
  const requestId = Date.now();
  console.log(`[GET:${requestId}] Starting vector search request`);

  try {
    // Get search text from query parameters
    const { searchParams } = new URL(request.url);
    const text = searchParams.get('text');

    if (!text) {
      console.warn(`[GET:${requestId}] Validation failed - missing text parameter`);
      return NextResponse.json(
        {
          error: 'Missing required parameter',
          message: 'text parameter is required for vector search',
        },
        { status: 400, headers: corsHeaders }
      );
    }

    // Get authenticated user
    console.log(`[GET:${requestId}] Authenticating user`);
    const userId = await getAuthenticatedUser(request);

    if (!userId) {
      console.warn(`[GET:${requestId}] Authentication failed - no user found`);
      return NextResponse.json(
        {
          error: 'Unauthorized',
          message: 'Authentication required to perform vector search',
        },
        { status: 401, headers: corsHeaders }
      );
    }

    console.log(`[GET:${requestId}] User authenticated: ${userId}`);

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

    // Generate query vector
    console.log(`[GET:${requestId}] Generating embeddings for search text`);
    const queryVector = await GetEmbeddings(text);

    // Get notes collection
    const notesCollection = db.collection('notes');

    // Perform vector search
    console.log(`[GET:${requestId}] Performing vector search`);
    const agg = [
      {
        '$vectorSearch': {
          'index': 'vector_index',
          'path': 'vector',
          'queryVector': queryVector,
          'numCandidates': 150,
          'limit': 5
        }
      },
      {
        '$match': {
          '$or': [
            { isPublic: true },
            { userId: userId }
          ]
        }
      },
      {
        '$project': {
          '_id': 1,
          'text': 1,
          'url': 1,
          'createdAt': 1,
          'score': {
            '$meta': 'vectorSearchScore'
          }
        }
      }
    ];

    const result = await notesCollection.aggregate(agg);
    const similarNotes = await result.toArray();

    console.log(`[GET:${requestId}] ✓ Vector search completed, found ${similarNotes.length} similar notes`);
    
    return NextResponse.json(
      similarNotes.map(note => ({
        _id: note._id.toString(),
        text: note.text,
        url: note.url,
        createdAt: note.createdAt,
        score: note.score
      })),
      { status: 200, headers: corsHeaders }
    );

  } catch (error) {
    console.error(`[GET:${requestId}] ✗ Unhandled error:`, error);
    return NextResponse.json(
      {
        error: 'Internal server error',
        message: 'Failed to perform vector search',
        details:
          process.env.NODE_ENV === 'development'
            ? (error as Error).message
            : undefined,
      },
      { status: 500, headers: corsHeaders }
    );
  }
}
