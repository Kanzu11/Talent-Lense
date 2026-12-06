import mongoose from "mongoose";
import { connectDatabase, disconnectDatabase, getDatabaseMode } from "../config/db.js";
import { env } from "../config/env.js";
import { ResumeChunkModel } from "../models/ResumeChunk.js";

async function run() {
  const dbInfo = await connectDatabase();

  if (getDatabaseMode() !== "atlas") {
    console.log(
      "[Vector Index] Connected to in-memory/local MongoDB. Set MONGODB_URI to a MongoDB Atlas cluster in .env to provision the Atlas Vector Search index."
    );
    await disconnectDatabase();
    return;
  }

  const db = mongoose.connection.db;
  if (!db) {
    throw new Error("Database handle unavailable after connect.");
  }

  const collectionName = ResumeChunkModel.collection.collectionName;
  const existingCollections = await db
    .listCollections({ name: collectionName })
    .toArray();

  if (existingCollections.length === 0) {
    await db.createCollection(collectionName);
  }

  const coll = db.collection(collectionName);
  const indexName = env.VECTOR_INDEX_NAME;

  try {
    const existingIndexes = await coll.listSearchIndexes(indexName).toArray();
    if (existingIndexes.length > 0) {
      console.log(
        `[Vector Index] Search index "${indexName}" already exists on "${collectionName}" (dims=${env.EMBED_DIMS}).`
      );
      await disconnectDatabase();
      return;
    }
  } catch {
    // Proceed to creation if listSearchIndexes is not populated yet
  }

  const createdName = await coll.createSearchIndex({
    name: indexName,
    type: "vectorSearch",
    definition: {
      fields: [
        {
          type: "vector",
          path: "embedding",
          numDimensions: env.EMBED_DIMS,
          similarity: "cosine",
        },
        { type: "filter", path: "candidateId" },
        { type: "filter", path: "jobId" },
        { type: "filter", path: "orgId" },
      ],
    },
  });

  console.log(
    `[Vector Index] Provisioned Atlas Vector Search index "${createdName}" on "${collectionName}" (${dbInfo.mode}, ${env.EMBED_DIMS} dims, cosine).`
  );
  await disconnectDatabase();
}

run().catch((err) => {
  console.error("[Vector Index] Failed to create Atlas Vector Search index:", err);
  process.exit(1);
});

