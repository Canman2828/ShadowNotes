declare global {
  interface Window {
    Clerk?: {
      session?: {
        getToken: () => Promise<string | null>;
      };
    };
  }
}
import { type Note } from "~utils/notesInterface";

export {}

/**
 * Fetch notes for a specific URL
 */
export async function getNote(url: string): Promise<Note[] | null> {
  try {
    const encodedUrl = encodeURIComponent(url);

    const response = await fetch(
      `http://localhost:3000/api/getnotes?url=${encodedUrl}`,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.ok) {
      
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