import { GoogleGenerativeAI } from "@google/generative-ai";

// Initialize the Google Generative AI client
const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY);

/**
 * Generate embeddings for text using Google's Generative AI
 * @param {string} text - The text to generate embeddings for
 * @returns {Promise<number[]>} Array of embedding values
 */
export default async function GetEmbeddings(text) {
  try {
    if (!text || text.trim().length === 0) {
      throw new Error('Text cannot be empty');
    }

    // Get the embedding model
    const model = genAI.getGenerativeModel({ model: "text-embedding-004" });
    
    // Generate embeddings
    const result = await model.embedContent(text);
    
    // Return the embedding values
    return result.embedding.values;
  } catch (error) {
    console.error('[VECTOR-GEN] Error generating embeddings:', error);
    throw error;
  }
}

/* Example usage:
async function main() {
  const text = "Your sample text here";
  try {
    const embeddings = await GetEmbeddings(text);
    console.log('Embedding dimensions:', embeddings.length);
    console.log('First 5 values:', embeddings.slice(0, 5));
  } catch (error) {
    console.error("Error getting embeddings:", error);
  }
}
// Uncomment to test:
// main();
*/