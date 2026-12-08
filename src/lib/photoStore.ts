import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import type { Photo } from '@/data/types';

const DATA_DIR = path.join(process.cwd(), 'data');
const UPLOAD_DIR = path.join(DATA_DIR, 'photo-uploads');
const DB_PATH = path.join(DATA_DIR, 'photos.db');

type PhotoRow = {
  id: number;
  src: string;
  cap: string;
  loc: Photo['loc'];
  loc_label: string;
  year: string;
  created_at: string;
};

export type ManagedPhoto = Photo & {
  id: number;
  createdAt: string;
};

export type NewManagedPhoto = {
  fileName: string;
  cap: string;
  loc: Photo['loc'];
  locLabel: string;
  year: string;
};

let database: Database.Database | null = null;

function getDatabase() {
  if (database) return database;

  fs.mkdirSync(DATA_DIR, { recursive: true });
  database = new Database(DB_PATH);
  database.exec(`
    CREATE TABLE IF NOT EXISTS uploaded_photos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      file_name TEXT NOT NULL UNIQUE,
      src TEXT NOT NULL,
      cap TEXT NOT NULL,
      loc TEXT NOT NULL,
      loc_label TEXT NOT NULL,
      year TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
  return database;
}

function toManagedPhoto(row: PhotoRow): ManagedPhoto {
  return {
    id: row.id,
    src: row.src,
    cap: row.cap,
    loc: row.loc,
    locLabel: row.loc_label,
    year: row.year,
    g: 'linear-gradient(150deg,#173b53,#080f17)',
    createdAt: row.created_at,
  };
}

export function uploadedPhotos() {
  const rows = getDatabase()
    .prepare('SELECT id, src, cap, loc, loc_label, year, created_at FROM uploaded_photos ORDER BY id DESC')
    .all() as PhotoRow[];
  return rows.map(toManagedPhoto);
}

export function createManagedPhoto(photo: NewManagedPhoto) {
  const src = `/media/${photo.fileName}`;
  const result = getDatabase().prepare(`
    INSERT INTO uploaded_photos (file_name, src, cap, loc, loc_label, year)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(photo.fileName, src, photo.cap, photo.loc, photo.locLabel, photo.year);

  return {
    id: result.lastInsertRowid as number,
    src,
    cap: photo.cap,
    loc: photo.loc,
    locLabel: photo.locLabel,
    year: photo.year,
    g: 'linear-gradient(150deg,#173b53,#080f17)',
    createdAt: new Date().toISOString(),
  } satisfies ManagedPhoto;
}

export function removeManagedPhoto(id: number) {
  const row = getDatabase()
    .prepare('SELECT file_name FROM uploaded_photos WHERE id = ?')
    .get(id) as { file_name: string } | undefined;
  if (!row) return null;

  getDatabase().prepare('DELETE FROM uploaded_photos WHERE id = ?').run(id);
  return row.file_name;
}

export function photoUploadDirectory() {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  return UPLOAD_DIR;
}

export function uploadedPhotoPath(fileName: string) {
  if (path.basename(fileName) !== fileName) return null;
  return path.join(UPLOAD_DIR, fileName);
}
