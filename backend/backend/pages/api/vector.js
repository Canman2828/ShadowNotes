import dbConfig from '../../lib/db-config.js';
import GetEmbeddings from '../../lib/vector-gen.js';
import { getAuth, clerkClient } from '@clerk/nextjs/server'

/**
 * Extract user information from request headers
 * @param {Object} req - Request object
 * @returns {Object|null} User object or null if not authenticated
 */
async function getUserFromHeaders(req) {
    try {
        const { isAuthenticated, userId } = getAuth(req)

        if (!isAuthenticated) {
            return null
          }
        
          return userId
        
    } catch (error) {
        console.error('Error parsing user from headers:', error);
        return null;
    }
}

/**
 * Set CORS headers for cross-origin requests
 * @param {Object} res - Response object
 */
function setCorsHeaders(res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Max-Age', '86400'); // 24 hours
}

/**
 * Handle OPTIONS requests for CORS preflight
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
function handleOptions(req, res) {
    setCorsHeaders(res);
    res.status(200).end();
}

/**
 * Handle POST requests - Find similar notes using vector search
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
async function handlePost(req, res) {
    try {
        const { text } = req.body;

        if (!text) {
            return res.status(400).json({
                error: 'Missing required field',
                message: 'text is required'
            });
        }

        const user = await getUserFromHeaders(req);

        if (!user) {
            return res.status(401).json({
                error: 'Unauthorized',
                message: 'Authentication required to perform vector search'
            });
        }

        // Ensure database is connected
        try {
            const dbConfigInstance = dbConfig.default || dbConfig;
            await dbConfigInstance.initialize();
        } catch (dbError) {
            console.error('Database connection error:', dbError);
            return res.status(503).json({
                error: 'Database connection failed',
                message: 'Unable to connect to database'
            });
        }

        const queryVector = await GetEmbeddings(text);

        const notesCollection = (dbConfig.default || dbConfig).getCollection('notes');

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
                        { userId: user }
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

        res.status(200).json(similarNotes);

    } catch (error) {
        console.error('Error performing vector search:', error);
        res.status(500).json({
            error: 'Internal server error',
            message: 'Failed to perform vector search'
        });
    }
}

/**
 * Main API handler function for Next.js
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
export default async function handler(req, res) {
    setCorsHeaders(res);

    switch (req.method) {
        case 'OPTIONS':
            handleOptions(req, res);
            break;

        case 'POST':
            await handlePost(req, res);
            break;

        default:
            res.status(405).json({
                error: 'Method not allowed',
                message: `HTTP method ${req.method} is not supported`
            });
            break;
    }
}
