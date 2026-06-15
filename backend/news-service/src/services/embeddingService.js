import { pipeline } from '@xenova/transformers';

let extractor = null;

/**
 * Computes the 384-dimensional vector embedding for the input text using Xenova/all-MiniLM-L6-v2.
 * @param {string} text 
 * @returns {Promise<number[]>}
 */
export async function getEmbedding(text) {
  if (!text) {
    return new Array(384).fill(0);
  }
  try {
    if (!extractor) {
      console.log('Loading local HuggingFace embedding model (Xenova/all-MiniLM-L6-v2)...');
      extractor = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
      console.log('HuggingFace embedding model loaded successfully.');
    }
    const output = await extractor(text, { pooling: 'mean', normalize: true });
    return Array.from(output.data);
  } catch (err) {
    console.error('Error generating embedding:', err);
    throw err;
  }
}
