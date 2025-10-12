import dbConfig from '../../lib/db-config.js';
import GetEmbeddings from '../../lib/vector-gen.js';
import { getAuth } from '@clerk/nextjs/server';
import { ObjectId } from 'mongodb';

/**
 * Set CORS headers for cross-origin requests
 * @param {Object} res - Response object
 */
function setCorsHeaders(res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-User-Token, X-User-ID');
    res.setHeader('Access-Control-Max-Age', '86400'); // 24 hours
}

/**
 * Extract user information from request headers
 * @param {Object} req - Request object
 * @returns {string|null} User ID or null if not authenticated
 */
async function getUserFromHeaders(req) {
    try {
        const { userId } = getAuth(req);
        return userId || null;
    } catch (error) {
        console.error('[AUTH] Error getting user from headers:', error);
        return null;
    }
}

/**
 * Handle OPTIONS requests for CORS preflight
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
function handleOptions(req, res) {
    console.log('[OPTIONS] CORS preflight request received');
    setCorsHeaders(res);
    res.status(200).end();
}

/**
 * Handle POST requests - Create or update a note
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
async function handlePost(req, res) {
    const requestId = Date.now();
    console.log(`[POST:${requestId}] Starting request`);
    
    try {
        const { url, text, isPublic, highlightedText, id } = req.body;
        console.log(`[POST:${requestId}] Request body:`, {
            url: url?.substring(0, 50) + '...',
            textLength: text?.length,
            highlightedTextLength: highlightedText?.length,
            isPublic,
            noteId: id || 'NEW'
        });

        // Validate required fields
        if (!url || !text || !highlightedText) {
            console.warn(`[POST:${requestId}] Validation failed - missing required fields`);
            return res.status(400).json({
                error: 'Missing required fields',
                message: 'url, text, and highlightedText are required'
            });
        }

        // Validate isPublic field
        if (typeof isPublic !== 'boolean') {
            console.warn(`[POST:${requestId}] Validation failed - isPublic must be boolean, got: ${typeof isPublic}`);
            return res.status(400).json({
                error: 'Invalid isPublic field',
                message: 'isPublic must be a boolean value'
            });
        }

        // Get user information from headers
        console.log(`[POST:${requestId}] Authenticating user`);
        const userId = await getUserFromHeaders(req);

        if (!userId) {
            console.warn(`[POST:${requestId}] Authentication failed - no user found`);
            return res.status(401).json({
                error: 'Unauthorized',
                message: 'Authentication required to create notes'
            });
        }
        console.log(`[POST:${requestId}] User authenticated: ${userId}`);

        // Ensure database is connected
        try {
            console.log(`[POST:${requestId}] Connecting to database`);
            const dbConfigInstance = dbConfig.default || dbConfig;
            await dbConfigInstance.initialize();
            console.log(`[POST:${requestId}] Database connected`);
        } catch (dbError) {
            console.error(`[POST:${requestId}] Database connection failed:`, dbError);
            return res.status(503).json({
                error: 'Database connection failed',
                message: 'Unable to connect to database'
            });
        }

        // Get notes collection
        const notesCollection = (dbConfig.default || dbConfig).getCollection('notes');
        
        if (id) {
            // UPDATE EXISTING NOTE
            console.log(`[POST:${requestId}] Updating note: ${id}`);
            
            const noteId = new ObjectId(id);
            const existingNote = await notesCollection.findOne({ _id: noteId });

            if (!existingNote) {
                console.warn(`[POST:${requestId}] Note not found: ${id}`);
                return res.status(404).json({
                    error: 'Note not found',
                    message: 'No note found with the provided ID'
                });
            }

            console.log(`[POST:${requestId}] Found note, checking permissions (owner: ${existingNote.userId})`);

            // Check if user owns the note
            if (existingNote.userId !== userId) {
                console.warn(`[POST:${requestId}] Permission denied - user ${userId} cannot update note owned by ${existingNote.userId}`);
                return res.status(403).json({
                    error: 'Forbidden',
                    message: 'You do not have permission to update this note'
                });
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
                vector: vector
            };

            console.log(`[POST:${requestId}] Updating note in database`);
            const updateResult = await notesCollection.updateOne(
                { _id: noteId },
                { $set: updatedNote }
            );

            if (updateResult.modifiedCount === 0) {
                console.error(`[POST:${requestId}] Update failed - no documents modified`);
                return res.status(500).json({
                    error: 'Update failed',
                    message: 'Failed to update the note'
                });
            }

            console.log(`[POST:${requestId}] ✓ Note updated successfully`);
            return res.status(200).json({
                success: true,
                message: 'Note updated successfully',
                noteId: noteId,
                note: {
                    _id: noteId,
                    url: updatedNote.url,
                    text: updatedNote.text,
                    highlightedText: updatedNote.highlightedText,
                    isPublic: updatedNote.isPublic,
                    userId: existingNote.userId,
                    createdAt: existingNote.createdAt,
                    updatedAt: updatedNote.updatedAt
                }
            });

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
                vector: vector
            };

            console.log(`[POST:${requestId}] Inserting note into database`);
            const result = await notesCollection.insertOne(newNote);

            console.log(`[POST:${requestId}] ✓ Note created successfully with ID: ${result.insertedId}`);
            return res.status(201).json({
                success: true,
                message: 'Note created successfully',
                noteId: result.insertedId,
                note: {
                    _id: result.insertedId,
                    url: newNote.url,
                    text: newNote.text,
                    highlightedText: newNote.highlightedText,
                    isPublic: newNote.isPublic,
                    userId: newNote.userId,
                    createdAt: newNote.createdAt,
                    updatedAt: newNote.updatedAt
                }
            });
        }

    } catch (error) {
        console.error(`[POST:${requestId}] ✗ Unhandled error:`, error);
        return res.status(500).json({
            error: 'Internal server error',
            message: 'Failed to process note',
            details: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
}

/**
 * Handle GET requests - Fetch notes for a URL
 * Returns user's own notes for the specified URL
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
async function handleGet(req, res) {
    const requestId = Date.now();
    console.log(`[GET:${requestId}] Starting request`);
    
    try {
        const { url } = req.query;
        console.log(`[GET:${requestId}] URL parameter: ${url?.substring(0, 50)}...`);

        // Validate required query parameter
        if (!url) {
            console.warn(`[GET:${requestId}] Validation failed - missing url parameter`);
            return res.status(400).json({
                error: 'Missing required parameter',
                message: 'url query parameter is required'
            });
        }

        // Get user information from headers
        console.log(`[GET:${requestId}] Authenticating user`);
        const userId = await getUserFromHeaders(req);

        if (!userId) {
            console.warn(`[GET:${requestId}] Authentication failed - no user found`);
            return res.status(401).json({
                error: 'Unauthorized',
                message: 'Authentication required'
            });
        }
        console.log(`[GET:${requestId}] User authenticated: ${userId}`);

        // Ensure database is connected
        try {
            console.log(`[GET:${requestId}] Connecting to database`);
            const dbConfigInstance = dbConfig.default || dbConfig;
            await dbConfigInstance.initialize();
            console.log(`[GET:${requestId}] Database connected`);
        } catch (dbError) {
            console.error(`[GET:${requestId}] Database connection failed:`, dbError);
            return res.status(503).json({
                error: 'Database connection failed',
                message: 'Unable to connect to database'
            });
        }

        // Get notes collection
        const notesCollection = (dbConfig.default || dbConfig).getCollection('notes');

        // Build query to fetch user's notes for this URL
        const query = {
            url: url.trim(),
            userId: userId
        };
        console.log(`[GET:${requestId}] Query:`, query);

        // Fetch notes from database
        console.log(`[GET:${requestId}] Fetching notes from database`);
        const notes = await notesCollection
            .find(query)
            .sort({ createdAt: -1 })
            .toArray();

        console.log(`[GET:${requestId}] Found ${notes.length} note(s)`);

        // Clean up response - don't expose sensitive data
        const cleanNotes = notes.map(note => ({
            _id: note._id,
            url: note.url,
            text: note.text,
            isPublic: note.isPublic,
            highlightedText: note.highlightedText,
            createdAt: note.createdAt,
            updatedAt: note.updatedAt
        }));

        console.log(`[GET:${requestId}] ✓ Sending ${cleanNotes.length} note(s)`);
        return res.status(200).json(cleanNotes);

    } catch (error) {
        console.error(`[GET:${requestId}] ✗ Unhandled error:`, error);
        return res.status(500).json({
            error: 'Internal server error',
            message: 'Failed to fetch notes',
            details: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
}

/**
 * Main API handler function for Next.js
 * Handles GET and POST requests for notes
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
export default async function handler(req, res) {
    console.log(`[HANDLER] ${req.method} ${req.url}`);
    
    // Add CORS headers to all responses
    setCorsHeaders(res);

    // Handle different HTTP methods
    switch (req.method) {
        case 'OPTIONS':
            handleOptions(req, res);
            break;

        case 'POST':
            await handlePost(req, res);
            break;

        case 'GET':
            await handleGet(req, res);
            break;

        default:
            console.warn(`[HANDLER] Method not allowed: ${req.method}`);
            res.status(405).json({
                error: 'Method not allowed',
                message: `HTTP method ${req.method} is not supported`
            });
            break;
    }
}