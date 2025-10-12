
interface Note {
  _id: string;
  url: string;
  text: string;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
  highlightedText: string;
}

export async function getNote(url: string): Promise<Note[] | null> {
  try {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
    };

    const response = await fetch(`localhost:3000/api/notes?url=${encodeURIComponent(url)}`, {
      method: 'GET',
      headers: headers,
    });
    
    if (!response.ok) {
      if (response.status === 404) {
        return null;
      }
      // If the backend sends an error message, try to parse it
      const errorData = await response.json().catch(() => ({ message: response.statusText }));
      throw new Error(`Failed to fetch notes: ${errorData.message || response.statusText}`);
    }
    
    const notes: Note[] = await response.json();
    return notes;
  } catch (error) {
    console.error('Error fetching notes:', error);
    throw error;
  }
}
