# News Service (Node.js)

A service for aggregating news from multiple API providers, storing metadata in PostgreSQL, article full text in MongoDB, computing semantic embeddings locally using transformers.js, and running semantic searches.

## Installation & Setup

1. Make sure you have installed dependencies:
   ```bash
   npm install
   ```

2. Configuration:
   Create a `.env` file based on `.env.example`. Make sure you fill in valid keys for the news APIs.

3. Start the service:
   ```bash
   npm start
   ```

---

## MongoDB Atlas Vector Search Index Configuration

To enable vector search via MongoDB Atlas, you must manually create a search index on the `article_embeddings` collection. Follow these steps:

1. Log in to your **MongoDB Atlas Console**.
2. Navigate to your database cluster and select **Search** in the tabs.
3. Click **Create Search Index**.
4. Select **JSON Editor** under **Atlas Vector Search** and click **Next**.
5. Choose your database (e.g. `newsdb`) and select the `article_embeddings` collection.
6. Enter `article_vector_index` as the **Index Name**.
7. Paste the following configuration in the editor:

```json
{
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 384,
      "similarity": "cosine"
    }
  ]
}
```

8. Click **Create Search Index**. It may take a couple of minutes to build.

### Local Fallback Mode
If MongoDB Atlas or the vector index is not available (e.g., during local offline testing with a local MongoDB instance), the search service will automatically fall back to computing **brute-force cosine similarity** in-memory over all documents in the `article_embeddings` collection. A warning will be logged to the console, and search results will be returned successfully.
