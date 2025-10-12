import { json } from "stream/consumers";
import type { Note } from "~utils/notesInterface";

declare global {
  interface Window {
    Clerk?: {
      session?: {
        getToken: () => Promise<string | null>;
      };
    };
  }
}

export {}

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
export async function sendNotes(notes: Note[]): Promise<Note[] | null> {
  const newNotes: Note[] = []
  try {
    const token = await getAuthToken();

    if (!token) {
      console.error('[API] No authentication token available');
      return null;
    }
    for (const note of notes) {
      console.log(JSON.stringify(note))

    const response = await fetch(
      `http://localhost:3000/api/notes`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(note)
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

    const return_note: Note = await response.json();
    newNotes.push(return_note);
    return notes.length > 0 ? notes : null;
  }
  } catch (error) {
    console.error('[API] Error fetching notes:', error);
    throw error;
  } finally{
    return newNotes
  }
}