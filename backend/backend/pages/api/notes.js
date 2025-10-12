import dbConfig from '../../lib/db-config.js';
import GetEmbeddings from '../../lib/vector-gen.js';
import { getAuth, clerkClient } from '@clerk/nextjs/server'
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
 * Handle OPTIONS requests for CORS preflight
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
function handleOptions(req, res) {
    setCorsHeaders(res);
    res.status(200).end();
}

/**
 * Handle POST requests - Create a new note
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
async function handlePost(req, res) {
    try {
        const { url, text, isPublic, highlightedText, id } = req.body;

        // Validate required fields
        if (!url || !text || !highlightedText) {
            return res.status(400).json({
                error: 'Missing required fields',
                message: 'Both url and text are required'
            });
        }

        // Validate isPublic field
        if (typeof isPublic !== 'boolean') {
            return res.status(400).json({
                error: 'Invalid isPublic field',
                message: 'isPublic must be a boolean value'
            });
        }

        // Get user information from headers
        const user = await getUserFromHeaders(req);

        if (!user) {
            return res.status(401).json({
                error: 'Unauthorized',
                message: 'Authentication required to create notes'
            });
        }

        // Ensure database is connected
        try {
            // Handle both ES6 and CommonJS module formats
            const dbConfigInstance = dbConfig.default || dbConfig;
            await dbConfigInstance.initialize();
        } catch (dbError) {
            console.error('Database connection error:', dbError);
            return res.status(503).json({
                error: 'Database connection failed',
                message: 'Unable to connect to database'
            });
        }

        // Get notes collection
        const notesCollection = (dbConfig.default || dbConfig).getCollection('notes');
        
        if(id){
            // Find the note by ID

const noteId = new ObjectId(id);
            const existingNote = await notesCollection.findOne({ _id: noteId });

            if (!existingNote) {
                return res.status(404).json({
                    error: 'Note not found',
                    message: 'No note found with the provided ID'
                });
            }

            // Check if user owns the note or if it's public
            if (existingNote.userId !== user && !existingNote.isPublic) {
                return res.status(403).json({
                    error: 'Forbidden',
                    message: 'You do not have permission to update this note'
                });
            }

            // Update the existing note
            const updatedNote = {
                url: url.trim(),
                text: text.trim(),
                highlightedText: highlightedText.trim(),
                isPublic: isPublic,
                updatedAt: new Date(),
                vector: await GetEmbeddings(text.trim())
            };

            const updateResult = await notesCollection.updateOne(
                { _id: noteId },
                { $set: updatedNote }
            );

            if (updateResult.modifiedCount === 0) {
                return res.status(500).json({
                    error: 'Update failed',
                    message: 'Failed to update the note'
                });
            }

            // Return success response
            res.status(200).json({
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

        }
        else{
        // Create new note document with user information
        const newNote = {
            url: url.trim(),
            text: text.trim(),
            isPublic: isPublic,
            userId: user?.userId || null, // Associate note with user if authenticated
            userToken: user?.token || null, // Store token reference for validation
            createdAt: new Date(),
            updatedAt: new Date(),
            vector: await GetEmbeddings(text.trim())
        };
    

        

        // Save note to database
        const result = await notesCollection.insertOne(newNote);

        // Return success response (don't expose sensitive user data)
        res.status(201).json({
            success: true,
            message: 'Note created successfully',
            noteId: result.insertedId,
            note: {
                _id: result.insertedId,
                url: newNote.url,
                text: newNote.text,
                isPublic: newNote.isPublic,
                userId: newNote.userId,
                createdAt: newNote.createdAt,
                updatedAt: newNote.updatedAt
            }
        });
    }

    } catch (error) {
        console.error('Error creating note:', error);
        res.status(500).json({
            error: 'Internal server error',
            message: 'Failed to create note'
        });
    }
}

/**
 * Handle GET requests - Fetch notes for a URL
 * Returns public notes and user's own notes if authenticated
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
async function handleGet(req, res) {
    try {
        const { url } = req.query;

        // Validate required query parameter
        if (!url) {
            return res.status(400).json({
                error: 'Missing required parameter',
                message: 'url query parameter is required'
            });
        }

        // Get user information from headers
        const user = await getUserFromHeaders(req);

        if (!user) {
            return res.status(400).json({
                error: 'Missing required user parameter',
                message: 'user is required'
            });
        }

        // Ensure database is connected
        try {
            // Handle both ES6 and CommonJS module formats
            const dbConfigInstance = dbConfig.default || dbConfig;
            await dbConfigInstance.initialize();
        } catch (dbError) {
            console.error('Database connection error:', dbError);
            return res.status(503).json({
                error: 'Database connection failed',
                message: 'Unable to connect to database'
            });
        }

        // Get notes collection
        const notesCollection = (dbConfig.default || dbConfig).getCollection('notes');

        // Build query to fetch notes
        let query = { url: url.trim() };

        if (user) {
            // If user is authenticated, fetch public notes AND their own notes
            query = {
                url: url.trim(),
                $or: [
                    { isPublic: true }, // All public notes
                    { userId: user.userId } // User's own notes (public or private)
                ]
            };
        } else {
            // If not authenticated, only fetch public notes
            query = {
                url: url.trim(),
                isPublic: true
            };
        }

        // Fetch notes from database
        const notes = await notesCollection.find(query)
            .sort({ createdAt: -1 })
            .toArray();

        // Clean up response - don't expose sensitive user tokens
        const cleanNotes = notes.map(note => ({
            _id: note._id,
            url: note.url,
            text: note.text,
            isPublic: note.isPublic,
            createdAt: note.createdAt,
            updatedAt: note.updatedAt,
            highlightedText: note.highlightedText
        }));

        // Return the notes as a JSON array
        res.status(200).json(cleanNotes);

    } catch (error) {
        console.error('Error fetching notes:', error);
        res.status(500).json({
            error: 'Internal server error',
            message: 'Failed to fetch notes'
        });
    }
}

/**
 * Main API handler function for Next.js
 * This single file handles different request methods (GET and POST)
 * Takes user headers to match up with OAuth and parse User object to get UserID
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
export default async function handler(req, res) {
    // Add CORS headers to the response to allow the extension to make requests
    setCorsHeaders(res);

    // Handle different HTTP methods
    switch (req.method) {
        case 'OPTIONS':
            handleOptions(req, res);
            break;

        case 'POST':
            // For POST requests: Receive url, text, and isPublic from the request body
            // Also parse user headers for OAuth authentication to get UserID
            // Save a new note document to the notes collection in MongoDB with user association
            await handlePost(req, res);
            break;

        case 'GET':
            // For GET requests: Receive a url from the query parameters
            // Parse user headers to get UserID for authentication
            // Fetch public notes AND user's own notes (if authenticated)
            // Return the notes as a JSON array
            await handleGet(req, res);
            break;

        default:
            res.status(405).json({
                error: 'Method not allowed',
                message: `HTTP method ${req.method} is not supported`
            });
            break;
    }
}