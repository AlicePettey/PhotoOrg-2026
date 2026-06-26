import { create } from 'zustand';
import { getDatabase } from './database';

const useLabelStore = create((set, get) => ({
  labels: [],
  loading: false,
  error: null,

  // Load all labels
  loadLabels: async () => {
    set({ loading: true });
    try {
      const db = getDatabase();
      const result = await db.getAllAsync(
        'SELECT * FROM labels ORDER BY name ASC'
      );
      set({ labels: result || [], loading: false });
    } catch (error) {
      console.error('Error loading labels:', error);
      set({ error: error.message, loading: false });
    }
  },

  // Create a new label
  createLabel: async (name, color = '#007AFF') => {
    try {
      set({ loading: true });
      const db = getDatabase();
      
      await db.runAsync(
        'INSERT INTO labels (name, color) VALUES (?, ?)',
        [name, color]
      );

      await get().loadLabels();
      set({ loading: false });
    } catch (error) {
      console.error('Error creating label:', error);
      set({ error: error.message, loading: false });
      throw error;
    }
  },

  // Delete a label
  deleteLabel: async (labelId) => {
    try {
      set({ loading: true });
      const db = getDatabase();
      
      // Remove label associations
      await db.runAsync('DELETE FROM photo_labels WHERE label_id = ?', [labelId]);
      // Delete label
      await db.runAsync('DELETE FROM labels WHERE id = ?', [labelId]);

      await get().loadLabels();
      set({ loading: false });
    } catch (error) {
      console.error('Error deleting label:', error);
      set({ error: error.message, loading: false });
      throw error;
    }
  },

  // Update label
  updateLabel: async (labelId, name, color) => {
    try {
      set({ loading: true });
      const db = getDatabase();
      
      await db.runAsync(
        'UPDATE labels SET name = ?, color = ? WHERE id = ?',
        [name, color, labelId]
      );

      await get().loadLabels();
      set({ loading: false });
    } catch (error) {
      console.error('Error updating label:', error);
      set({ error: error.message, loading: false });
      throw error;
    }
  },

  // Add label to photo
  addLabelToPhoto: async (photoId, labelId) => {
    try {
      const db = getDatabase();
      
      await db.runAsync(
        'INSERT OR IGNORE INTO photo_labels (photo_id, label_id) VALUES (?, ?)',
        [photoId, labelId]
      );
    } catch (error) {
      console.error('Error adding label to photo:', error);
      throw error;
    }
  },

  // Remove label from photo
  removeLabelFromPhoto: async (photoId, labelId) => {
    try {
      const db = getDatabase();
      
      await db.runAsync(
        'DELETE FROM photo_labels WHERE photo_id = ? AND label_id = ?',
        [photoId, labelId]
      );
    } catch (error) {
      console.error('Error removing label from photo:', error);
      throw error;
    }
  },

  // Get photos with a specific label
  getPhotosWithLabel: async (labelId) => {
    try {
      const db = getDatabase();
      
      const result = await db.getAllAsync(
        `SELECT p.* FROM photos p
         INNER JOIN photo_labels pl ON p.id = pl.photo_id
         WHERE pl.label_id = ?
         ORDER BY p.createdAt DESC`,
        [labelId]
      );

      return result || [];
    } catch (error) {
      console.error('Error getting photos with label:', error);
      throw error;
    }
  },

  clearError: () => set({ error: null }),
}));

export default useLabelStore;
