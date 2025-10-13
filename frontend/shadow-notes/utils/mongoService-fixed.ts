class MongoService {
  private apiUrl: string;

  constructor() {
    // Use environment variable or default to local development
    this.apiUrl = process.env.PLASMO_PUBLIC_API_URL || 'http://localhost:3000/api';
    console.log('🔗 MongoService initialized with API URL:', this.apiUrl);
  }

  async savePublicNote(note: any) {
    try {
      const response = await fetch(`${this.apiUrl}/notes`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          ...note,
          isPublic: true,
          url: note.urlKey,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        })
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error('Error saving public note:', error);
      throw error;
    }
  }

  async getPublicNotes(urlKey: string) {
    try {
      const response = await fetch(`${this.apiUrl}/notes?url=${encodeURIComponent(urlKey)}`, {
        method: 'GET',
        headers: {
          'Accept': 'application/json'
        }
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      return Array.isArray(data) ? data : data.notes || [];
    } catch (error) {
      console.error('Error fetching public notes:', error);
      return [];
    }
  }

  async updatePublicNote(noteId: string, updates: any) {
    try {
      const response = await fetch(`${this.apiUrl}/notes/${noteId}`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          ...updates,
          updatedAt: new Date().toISOString()
        })
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error('Error updating public note:', error);
      throw error;
    }
  }

  async deletePublicNote(noteId: string) {
    try {
      const response = await fetch(`${this.apiUrl}/notes/${noteId}`, {
        method: 'DELETE',
        headers: {
          'Accept': 'application/json'
        }
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error('Error deleting public note:', error);
      throw error;
    }
  }

  // Check if MongoDB service is available
  async healthCheck() {
    try {
      const response = await fetch(`${this.apiUrl}/health`, {
        method: 'GET',
        headers: {
          'Accept': 'application/json'
        }
      });
      return response.ok;
    } catch (error) {
      console.warn('MongoDB service not available:', error);
      return false;
    }
  }
}

// Export singleton instance
const mongoService = new MongoService();
export default mongoService;