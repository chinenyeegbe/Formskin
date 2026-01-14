// Stub file for production builds
// This file is only used when DATABASE_URL is set in production
// In development, we use MemStorage from storage.ts

import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL must be set when using database storage');
}

const client = postgres(process.env.DATABASE_URL);
export const db = drizzle(client);
