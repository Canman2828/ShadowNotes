declare global {
  interface Window {
    Clerk?: {
      session?: {
        getToken: () => Promise<string | null>;
      };
    };
  }
}

export {};

// ============================================
// api.ts - API calls with proper authentication
// ============================================

interface Note {
  _id: string;
  url: string;
  text: string;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
  highlightedText: string;
}

/**
 * Get authentication token from Clerk
 */
async function getAuthToken(): Promise<string | null> {
  try {
    // Check if Clerk is loaded
    if (typeof window !== 'undefined' && window.Clerk?.session) {
      const token = await window.Clerk.session.getToken();
      return token;
    }
    return null;
  } catch (error) {
    console.error('[AUTH] Error getting token:', error);
    return null;
  }
}

/**
 * Fetch notes for a specific URL
 */
export async function getNote(url: string): Promise<Note[] | null> {
  try {
    const encodedUrl = encodeURIComponent(url);
    const token = await getAuthToken();

    if (!token) {
      console.error('[API] No authentication token available');
      return null;
    }

    const response = await fetch(
      `http://localhost:3000/api/notes?url=${encodedUrl}`,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
      }
    );

    if (!response.ok) {
      if (response.status === 401) {
        console.warn('[API] User not authenticated');
        return null;
      }

      if (response.status === 404) {
        return null;
      }

      const errorData = await response.json().catch(() => ({
        message: response.statusText,
      }));

      throw new Error(
        `Failed to fetch notes: ${errorData.message || response.statusText}`
      );
    }

    const notes: Note[] = await response.json();
    return notes.length > 0 ? notes : null;
  } catch (error) {
    console.error('[API] Error fetching notes:', error);
    throw error;
  }
}

/**
 * Create or update a note
 */
export async function saveNote(noteData: {
  url: string;
  text: string;
  highlightedText: string;
  isPublic: boolean;
  id?: string;
}): Promise<Note | null> {
  try {
    const token = await getAuthToken();

    if (!token) {
      console.error('[API] No authentication token available');
      return null;
    }

    const response = await fetch('http://localhost:3000/api/notes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify(noteData),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({
        message: response.statusText,
      }));

      throw new Error(
        `Failed to save note: ${errorData.message || response.statusText}`
      );
    }

    const result = await response.json();
    return result.note;
  } catch (error) {
    console.error('[API] Error saving note:', error);
    throw error;
  }
}