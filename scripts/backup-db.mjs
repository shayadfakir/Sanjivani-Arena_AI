#!/usr/bin/env node
/**
 * ClassQuiz — Cross-Platform Database Backup Script
 * 
 * Usage:
 *   node scripts/backup-db.mjs [optional_mongo_uri]
 * 
 * Backs up all ClassQuiz collections to a timestamped JSON directory in backups/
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

const mongoUri = process.argv[2] || process.env.MONGODB_URI;

if (!mongoUri) {
  console.error('❌ Error: MONGODB_URI not found in environment or arguments.');
  process.exit(1);
}

const COLLECTIONS = ['users', 'quizzes', 'livesessions', 'submissions', 'coinledgers'];

async function runBackup() {
  console.log(`\n======================================================`);
  console.log(`📦 ClassQuiz Database Backup Utility`);
  console.log(`Connecting to: ${mongoUri.replace(/:([^:@]+)@/, ':****@')}`);
  console.log(`======================================================\n`);

  try {
    await mongoose.connect(mongoUri);
    const db = mongoose.connection.db;

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupDir = path.resolve(__dirname, `../backups/backup-${timestamp}`);
    await fs.mkdir(backupDir, { recursive: true });

    let totalDocs = 0;

    for (const collName of COLLECTIONS) {
      try {
        const collection = db.collection(collName);
        const docs = await collection.find({}).toArray();
        const filePath = path.join(backupDir, `${collName}.json`);
        await fs.writeFile(filePath, JSON.stringify(docs, null, 2), 'utf-8');
        console.log(`  ✔ [${collName}] Exported ${docs.length} documents -> ${collName}.json`);
        totalDocs += docs.length;
      } catch (err) {
        console.warn(`  ⚠ [${collName}] Collection not found or skipped: ${err.message}`);
      }
    }

    const manifest = {
      backupDate: new Date().toISOString(),
      collections: COLLECTIONS,
      totalDocuments: totalDocs,
      nodeVersion: process.version,
    };
    await fs.writeFile(path.join(backupDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf-8');

    console.log(`\n✨ Backup successfully completed!`);
    console.log(`📁 Destination: ${backupDir}`);
    console.log(`📊 Total Documents Saved: ${totalDocs}\n`);
  } catch (error) {
    console.error('❌ Backup failed:', error.message);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
}

runBackup();
