#!/usr/bin/env node
/**
 * ClassQuiz — Cross-Platform Database Restore Script
 * 
 * Usage:
 *   node scripts/restore-db.mjs <path_to_backup_directory> [optional_mongo_uri]
 */
import mongoose from 'mongoose';
import fs from 'fs/promises';
import path from 'path';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();

const targetDir = process.argv[2];
const mongoUri = process.argv[3] || process.env.MONGODB_URI;

if (!targetDir) {
  console.error('❌ Error: Path to backup directory is required.');
  console.log('Usage: node scripts/restore-db.mjs ./backups/backup-2026-11-22T... [mongodb_uri]');
  process.exit(1);
}

if (!mongoUri) {
  console.error('❌ Error: MONGODB_URI not found in environment or arguments.');
  process.exit(1);
}

const COLLECTIONS = ['users', 'quizzes', 'livesessions', 'submissions', 'coinledgers'];

async function runRestore() {
  const resolvedDir = path.resolve(process.cwd(), targetDir);
  console.log(`\n======================================================`);
  console.log(`♻️ ClassQuiz Database Restore Utility`);
  console.log(`Source Directory: ${resolvedDir}`);
  console.log(`Connecting to: ${mongoUri.replace(/:([^:@]+)@/, ':****@')}`);
  console.log(`======================================================\n`);

  try {
    await mongoose.connect(mongoUri);
    const db = mongoose.connection.db;

    let totalRestored = 0;

    for (const collName of COLLECTIONS) {
      const filePath = path.join(resolvedDir, `${collName}.json`);
      try {
        const fileData = await fs.readFile(filePath, 'utf-8');
        const docs = JSON.parse(fileData);

        if (Array.isArray(docs) && docs.length > 0) {
          const collection = db.collection(collName);
          // Insert docs with upsert or bulk write
          for (const doc of docs) {
            await collection.replaceOne({ _id: doc._id }, doc, { upsert: true });
          }
          console.log(`  ✔ [${collName}] Restored ${docs.length} documents.`);
          totalRestored += docs.length;
        } else {
          console.log(`  ℹ [${collName}] 0 documents in file, skipped.`);
        }
      } catch (err) {
        if (err.code !== 'ENOENT') {
          console.warn(`  ⚠ [${collName}] Restore warning: ${err.message}`);
        }
      }
    }

    console.log(`\n✨ Database restore successfully completed!`);
    console.log(`📊 Total Documents Restored / Synchronized: ${totalRestored}\n`);
  } catch (error) {
    console.error('❌ Restore failed:', error.message);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
}

runRestore();
