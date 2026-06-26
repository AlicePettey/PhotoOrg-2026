import { create } from 'zustand';
import { getDatabase } from './database';

const useCollectionStore = create((set, get) => ({
  collections: [],
  loading: false,
  error: null,

  // Load all collections
  loadCollections: async () => {
    set({ loading: true });
    try {
      const db = getDatabase();
      const result = await db.getAllAsync(
        `SELECT c.*, COUNT(cp.photo_id) as photo_count 
         FROM collections c
         LEFT JOIN collection_photos cp ON c.id = cp.collection_id
         GROUP BY c.id
         ORDER BY c.createdAt DESC`
      );
      set({ collections: result || [], loading: false });
    } catch (error) {
      console.error('Error loading collections:', error);
      set({ error: error.message, loading: false });
    }
  },

  // Create a new collection
  createCollection: async (name, description = '') => {
    try {
      set({ loading: true });
      const db = getDatabase();
      
      const result = await db.runAsync(
        'INSERT INTO collections (name, description) VALUES (?, ?)',
        [name, description]
      );

      await get().loadCollections();
      set({ loading: false });
      return result.lastInsertRowId;
    } catch (error) {
      console.error('Error creating collection:', error);
      set({ error: error.message, loading: false });
      throw error;
    }
  },

  // Delete a collection
  deleteCollection: async (collectionId) => {
    try {
      set({ loading: true });
      const db = getDatabase();
      
      // Remove photos from collection
      await db.runAsync('DELETE FROM collection_photos WHERE collection_id = ?', [collectionId]);
      // Delete collection
      await db.runAsync('DELETE FROM collections WHERE id = ?', [collectionId]);

      await get().loadCollections();
      set({ loading: false });
    } catch (error) {
      console.error('Error deleting collection:', error);
      set({ error: error.message, loading: false });
      throw error;
    }
  },

  // Update collection
  updateCollection: async (collectionId, name, description) => {
    try {
      set({ loading: true });
      const db = getDatabase();
      
      await db.runAsync(
        'UPDATE collections SET name = ?, description = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
        [name, description, collectionId]
      );

      await get().loadCollections();
      set({ loading: false });
    } catch (error) {
      console.error('Error updating collection:', error);
      set({ error: error.message, loading: false });
      throw error;
    }
  },

  // Add photo to collection
  addPhotoToCollection: async (collectionId, photoId) => {
    try {
      const db = getDatabase();
      
      await db.runAsync(
        'INSERT OR IGNORE INTO collection_photos (collection_id, photo_id) VALUES (?, ?)',
        [collectionId, photoId]
      );
    } catch (error) {
      console.error('Error adding photo to collection:', error);
      throw error;
    }
  },

  // Remove photo from collection
  removePhotoFromCollection: async (collectionId, photoId) => {
    try {
      const db = getDatabase();
      
      await db.runAsync(
        'DELETE FROM collection_photos WHERE collection_id = ? AND photo_id = ?',
        [collectionId, photoId]
      );
    } catch (error) {
      console.error('Error removing photo from collection:', error);
      throw error;
    }
  },

  // Get photos in a collection
  getCollectionPhotos: async (collectionId) => {
    try {
      const db = getDatabase();
      
      const result = await db.getAllAsync(
        `SELECT p.* FROM photos p
         INNER JOIN collection_photos cp ON p.id = cp.photo_id
         WHERE cp.collection_id = ?
         ORDER BY cp.addedAt DESC`,
        [collectionId]
      );

      return result || [];
    } catch (error) {
      console.error('Error getting collection photos:', error);
      throw error;
    }
  },

  clearError: () => set({ error: null }),
}));

export default useCollectionStore;
