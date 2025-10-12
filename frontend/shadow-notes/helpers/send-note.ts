import { useAuth } from "@clerk/chrome-extension";

interface NoteData {
  url: string;
  text: string;
  isPublic: boolean;
}

interface ApiResponse {
  success: boolean;
  message: string;
  noteId?: string;
  note?: any;
  error?: string;
}

/**
 * Send a note to the backend API
 * @param noteData - The note data to send
 * @returns Promise with the API response
 */
export async function sendNoteToAPI(noteData: NoteData): Promise<ApiResponse> {
  try {
    // Get user authentication token from Clerk
    const { getToken } = useAuth();
    const token = await getToken();

    const response = await fetch('http://localhost:3000/api/notes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': token ? `Bearer ${token}` : '',
        'X-User-Token': token || '',
        'X-User-ID': token ? 'authenticated-user' : '', // This should be the actual user ID from Clerk
      },
      body: JSON.stringify(noteData),
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || 'Failed to save note');
    }

    return {
      success: true,
      message: result.message,
      noteId: result.noteId,
      note: result.note,
    };
  } catch (error) {
    console.error('Error sending note to API:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    };
  }
}

/**
 * Get notes from the backend API for a specific URL
 * @param url - The URL to get notes for
 * @returns Promise with the notes array
 */
export async function getNotesFromAPI(url: string): Promise<any[]> {
  try {
    // Get user authentication token from Clerk
    const { getToken } = useAuth();
    const token = await getToken();

    const response = await fetch(`http://localhost:3000/api/notes?url=${encodeURIComponent(url)}`, {
      method: 'GET',
      headers: {
        'Authorization': token ? `Bearer ${token}` : '',
        'X-User-Token': token || '',
        'X-User-ID': token ? 'authenticated-user' : '', // This should be the actual user ID from Clerk
      },
    });

    if (!response.ok) {
      throw new Error('Failed to fetch notes');
    }

    const notes = await response.json();
    return Array.isArray(notes) ? notes : [];
  } catch (error) {
    console.error('Error fetching notes from API:', error);
    return [];
  }
}