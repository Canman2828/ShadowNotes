import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

/**
 * @param {string} text
 * @returns {Promise<number[]>}
 */
export default async function GetEmbeddings(text){
    const genAI = new GoogleGenAI({ apiKey: process.env.GOOGLE_API_KEY });
    const response = await genAI.models.embedContent({
        model: 'gemini-embedding-001',
        contents: [text],
        taskType: 'SEMANTIC_SIMILARITY',
        outputDimensionality: 768,
    });
    return response.embeddings[0].values;
}

/* Example usage:
async function main() {
  const text = "Your moma";
  try {
    const embeddings = await GetEmbeddings(text);
    console.log(embeddings);
  } catch (error) {
    console.error("Error getting embeddings:", error);
  }
}

main();
*/