import { create } from 'zustand';
import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import { getDatabase } from './database';
import { generateId } from '../utils/helpers';
import useCameraSettingsStore from './cameraSettingsStore';
import {
  getGlobalPhotosDir,
  getProjectNotesFile,
  getProjectPhotosDir,
  getProjectRootDir,
} from './paths';

// Notes file separator
const NOTE_SEPARATOR = `\n${'-'.repeat(80)}\n\n`;
const SAF = FileSystem.StorageAccessFramework;
const isAndroidSafLocation = (settings) =>
  Platform.OS === 'android' &&
  settings?.customSaveLocationType === 'saf' &&
  settings?.customSavePath &&
  SAF;

const createSafFileFromUri = async (directoryUri, filename, sourceUri, mimeType) => {
  const destinationUri = await SAF.createFileAsync(directoryUri, filename, mimeType);
  const base64 = await FileSystem.readAsStringAsync(sourceUri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  await FileSystem.writeAsStringAsync(destinationUri, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });
  return destinationUri;
};

const ensureSafProjectDirectory = async (db, projectId, rootUri) => {
  const project = await db.getFirstAsync('SELECT storage_uri FROM projects WHERE id = ?', [projectId]);
  if (project?.storage_uri) return project.storage_uri;

  const folderName = `project_${projectId}`;
  let projectUri;
  try {
    projectUri = await SAF.makeDirectoryAsync(rootUri, folderName);
  } catch (error) {
    projectUri = await SAF.makeDirectoryAsync(rootUri, `${folderName}_${Date.now()}`);
  }

  await db.runAsync('UPDATE projects SET storage_uri = ? WHERE id = ?', [projectUri, projectId]);
  return projectUri;
};

const ensureLocalDirectory = async (directoryUri) => {
  const dirInfo = await FileSystem.getInfoAsync(directoryUri);
  if (!dirInfo.exists) {
    await FileSystem.makeDirectoryAsync(directoryUri, { intermediates: true });
  }
};

// Helpers
const uniqNumeric = (arr) => {
  const out = [];
  const seen = new Set();
  for (const v of arr || []) {
    const n = Number(v);
    if (!Number.isFinite(n)) continue;
    if (seen.has(n)) continue;
    seen.add(n);
    out.push(n);
  }
  return out;
};

const usePhotoStore = create((set, get) => ({
  photos: [],
  loading: false,
  error: null,

  clearError: () => set({ error: null }),

  // Ensure base folders exist
  initPhotoStorage: async () => {
    try {
      const dir = getGlobalPhotosDir();
      const dirInfo = await FileSystem.getInfoAsync(dir);
      if (!dirInfo.exists) {
        await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
      }
      await get().loadPhotos();
    } catch (error) {
      console.error('Error initializing photo storage:', error);
      set({ error: error.message });
    }
  },

  // Load all photos from DB
  loadPhotos: async () => {
    set({ loading: true });
    try {
      const db = getDatabase();
      const result = await db.getAllAsync('SELECT * FROM photos ORDER BY createdAt DESC');
      set({ photos: result || [], loading: false });
    } catch (error) {
      console.error('Error loading photos:', error);
      set({ error: error.message, loading: false });
    }
  },

  /**
   * Get all notes for a photo (by projectId + filename).
   * Parses notes.txt and returns an array:
   * [{ timestamp, photoName, text }, ...]
   */
  getNotesForPhoto: async (projectId, photoName) => {
    try {
      if (!projectId || !photoName) return [];

      const db = getDatabase();
      const project = await db.getFirstAsync('SELECT notes_uri FROM projects WHERE id = ?', [projectId]);
      const notesFile = project?.notes_uri || getProjectNotesFile(projectId);

      let content = '';
      try {
        content = await FileSystem.readAsStringAsync(notesFile);
      } catch {
        return [];
      }

      const entries = content
        .split(NOTE_SEPARATOR)
        .map((s) => s.trim())
        .filter(Boolean);

      const notes = [];

      for (const entry of entries) {
        // Expected format:
        // [timestamp] Photo: filename
        // note text...
        const headerMatch = entry.match(/^\[(.*?)\]\s+Photo:\s+(.*?)\n([\s\S]*)$/);
        if (!headerMatch) continue;

        const ts = headerMatch[1]?.trim();
        const name = headerMatch[2]?.trim();
        const text = (headerMatch[3] || '').trim();

        if (name === photoName) {
          notes.push({ timestamp: ts, photoName: name, text });
        }
      }

      // newest first
      notes.sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));

      return notes;
    } catch (error) {
      console.error('Error reading notes:', error);
      return [];
    }
  },

  /**
   * Append a note entry into project notes.txt
   */
  saveNote: async (projectId, photoId, photoName, noteText) => {
    try {
      if (!projectId || !photoName) return;
      if (!noteText || !String(noteText).trim()) return;

      const settings = useCameraSettingsStore.getState().settings;
      const db = getDatabase();
      const timestamp = new Date().toISOString();
      const noteEntry = `[${timestamp}] Photo: ${photoName}\n${String(noteText).trim()}${NOTE_SEPARATOR}`;

      let existing = '';

      if (projectId && isAndroidSafLocation(settings)) {
        const projectDirectoryUri = await ensureSafProjectDirectory(db, projectId, settings.customSavePath);
        const project = await db.getFirstAsync('SELECT notes_uri FROM projects WHERE id = ?', [projectId]);
        let notesFile = project?.notes_uri;

        if (notesFile) {
          try {
            existing = await FileSystem.readAsStringAsync(notesFile);
          } catch {
            existing = '';
          }
        } else {
          notesFile = await SAF.createFileAsync(projectDirectoryUri, 'notes.txt', 'text/plain');
          await db.runAsync('UPDATE projects SET notes_uri = ? WHERE id = ?', [notesFile, projectId]);
        }

        await FileSystem.writeAsStringAsync(notesFile, existing + noteEntry);
        return;
      }

      const projectRoot = getProjectRootDir(projectId);
      await ensureLocalDirectory(projectRoot);

      const notesFile = getProjectNotesFile(projectId);
      try {
        existing = await FileSystem.readAsStringAsync(notesFile);
      } catch {
        existing = '';
      }

      await FileSystem.writeAsStringAsync(notesFile, existing + noteEntry);
    } catch (error) {
      console.error('Error saving note:', error);
      throw error;
    }
  },

  // Add a new photo (copies into project folder when projectId provided)
  addPhoto: async (photoUri, projectId, customFilename = null) => {
    try {
      set({ loading: true });

      const photoId = generateId();
      const filename = customFilename || `photo_${photoId}.jpg`;
      const settings = useCameraSettingsStore.getState().settings;
      const db = getDatabase();

      let destUri = '';
      if (projectId && isAndroidSafLocation(settings)) {
        const projectDirectoryUri = await ensureSafProjectDirectory(db, projectId, settings.customSavePath);
        destUri = await createSafFileFromUri(projectDirectoryUri, filename, photoUri, 'image/jpeg');
      } else if (projectId) {
        const projectDir = getProjectPhotosDir(projectId);
        await ensureLocalDirectory(projectDir);
        destUri = `${projectDir}${filename}`;
        await FileSystem.copyAsync({ from: photoUri, to: destUri });
      } else {
        const globalDir = getGlobalPhotosDir();
        await ensureLocalDirectory(globalDir);
        destUri = `${globalDir}${filename}`;
        await FileSystem.copyAsync({ from: photoUri, to: destUri });
      }

      // Get file info
      const info = await FileSystem.getInfoAsync(photoUri);

      // Create thumbnail (best-effort)
      let thumbnail = null;
      try {
        const manipResult = await ImageManipulator.manipulateAsync(
          photoUri,
          [{ resize: { width: 200, height: 200 } }],
          { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG }
        );
        thumbnail = manipResult.uri;
      } catch (e) {
        console.warn('Thumbnail creation failed:', e);
      }

      // Insert into DB
      await db.runAsync(
        `INSERT INTO photos (id, filename, uri, thumbnail, project_id, size)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [photoId, filename, destUri, thumbnail, projectId || null, info?.size || 0]
      );

      await get().loadPhotos();
      set({ loading: false });

      return photoId;
    } catch (error) {
      console.error('Error adding photo:', error);
      set({ error: error.message, loading: false });
      throw error;
    }
  },

  // Add multiple photos
  addPhotos: async (photoUris, projectId) => {
    try {
      set({ loading: true });

      const photoIds = [];
      for (const uri of photoUris) {
        try {
          const id = await get().addPhoto(uri, projectId);
          photoIds.push(id);
        } catch (error) {
          console.error('Error adding individual photo:', error);
        }
      }

      set({ loading: false });
      return photoIds;
    } catch (error) {
      console.error('Error adding multiple photos:', error);
      set({ error: error.message, loading: false });
      throw error;
    }
  },

  // Delete a photo (file + DB + associations)
  deletePhoto: async (photoId) => {
    try {
      set({ loading: true });

      const db = getDatabase();
      const photo = await db.getFirstAsync('SELECT * FROM photos WHERE id = ?', [photoId]);

      if (photo?.uri) {
        try {
          await FileSystem.deleteAsync(photo.uri, { idempotent: true });
        } catch (e) {
          console.warn('Error deleting photo file:', e);
        }
      }
      if (photo?.thumbnail) {
        try {
          await FileSystem.deleteAsync(photo.thumbnail, { idempotent: true });
        } catch (e) {
          console.warn('Error deleting thumbnail file:', e);
        }
      }

      await db.runAsync('DELETE FROM photo_labels WHERE photo_id = ?', [photoId]);
      await db.runAsync('DELETE FROM collection_photos WHERE photo_id = ?', [photoId]);
      await db.runAsync('DELETE FROM photos WHERE id = ?', [photoId]);

      await get().loadPhotos();
      set({ loading: false });
    } catch (error) {
      console.error('Error deleting photo:', error);
      set({ error: error.message, loading: false });
      throw error;
    }
  },

  /**
   * Set ALL label ids for a photo in one transaction-like flow.
   * labelIds: array of numbers/strings (ids)
   */
  setPhotoLabels: async (photoId, labelIds = []) => {
    try {
      const db = getDatabase();
      const ids = uniqNumeric(labelIds);

      // Clear existing
      await db.runAsync('DELETE FROM photo_labels WHERE photo_id = ?', [photoId]);

      // Insert new
      for (const labelId of ids) {
        await db.runAsync(
          'INSERT OR IGNORE INTO photo_labels (photo_id, label_id) VALUES (?, ?)',
          [photoId, labelId]
        );
      }

      return true;
    } catch (error) {
      console.error('Error setting photo labels:', error);
      throw error;
    }
  },

  /**
   * Toggle ONE label id on a photo.
   * Returns boolean: true if label added, false if removed
   */
  togglePhotoLabel: async (photoId, labelId) => {
    const id = Number(labelId);
    if (!Number.isFinite(id)) return false;

    try {
      const db = getDatabase();
      const existing = await db.getFirstAsync(
        'SELECT 1 as ok FROM photo_labels WHERE photo_id = ? AND label_id = ?',
        [photoId, id]
      );

      if (existing?.ok) {
        await db.runAsync('DELETE FROM photo_labels WHERE photo_id = ? AND label_id = ?', [photoId, id]);
        return false;
      }

      await db.runAsync('INSERT OR IGNORE INTO photo_labels (photo_id, label_id) VALUES (?, ?)', [photoId, id]);
      return true;
    } catch (error) {
      console.error('Error toggling photo label:', error);
      throw error;
    }
  },

  // Get photo details (includes label ids + names from labels table)
  getPhoto: async (photoId) => {
    try {
      const db = getDatabase();

      const photo = await db.getFirstAsync(
        `SELECT p.*,
                GROUP_CONCAT(l.id) as label_ids,
                GROUP_CONCAT(l.name) as label_names
         FROM photos p
         LEFT JOIN photo_labels pl ON p.id = pl.photo_id
         LEFT JOIN labels l ON pl.label_id = l.id
         WHERE p.id = ?
         GROUP BY p.id`,
        [photoId]
      );

      return photo;
    } catch (error) {
      console.error('Error getting photo:', error);
      throw error;
    }
  },

  // Search photos by filename or label name
  searchPhotos: async (query) => {
    try {
      if (!query || !String(query).trim()) {
        await get().loadPhotos();
        return;
      }

      const q = `%${String(query).trim()}%`;
      const db = getDatabase();

      const results = await db.getAllAsync(
        `SELECT DISTINCT p.* FROM photos p
         LEFT JOIN photo_labels pl ON p.id = pl.photo_id
         LEFT JOIN labels l ON pl.label_id = l.id
         WHERE p.filename LIKE ? OR l.name LIKE ?
         ORDER BY p.createdAt DESC`,
        [q, q]
      );

      set({ photos: results || [] });
    } catch (error) {
      console.error('Error searching photos:', error);
      set({ error: error.message });
    }
  },

  // Batch delete photos
  deletePhotos: async (photoIds) => {
    try {
      set({ loading: true });
      for (const id of photoIds) {
        await get().deletePhoto(id);
      }
      set({ loading: false });
    } catch (error) {
      console.error('Error deleting photos:', error);
      set({ error: error.message, loading: false });
      throw error;
    }
  },
}));

export default usePhotoStore;
