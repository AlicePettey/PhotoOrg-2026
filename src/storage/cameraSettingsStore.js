import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';

const useCameraSettingsStore = create((set, get) => ({
  settings: {
    zoomControl: 'volume', // 'volume', 'gesture', or 'both'
    defaultZoom: 1,
    quickTagsEnabled: true,
    autoConfirm: false,
    notesDefault: false,
    customSavePath: null, // null = use default DocumentDirectory/photos/
    customSaveLocationName: null,
    customSaveLocationType: null, // null = app storage, 'saf' = Android folder picker
    clickSoundEnabled: true, // new setting for click sound
  },
    setClickSoundEnabled: async (enabled) => {
      try {
        await get().saveSettings({ clickSoundEnabled: enabled });
      } catch (error) {
        console.error('Error setting click sound:', error);
      }
    },
  loading: false,
  error: null,

  // Load settings from storage
  loadSettings: async () => {
    set({ loading: true });
    try {
      const stored = await SecureStore.getItemAsync('camera_settings');
      if (stored) {
        const parsed = JSON.parse(stored);
        set({ settings: { ...get().settings, ...parsed } });
      }
      set({ loading: false });
    } catch (error) {
      console.error('Error loading camera settings:', error);
      set({ error: error.message, loading: false });
    }
  },

  // Save settings
  saveSettings: async (newSettings) => {
    try {
      set({ loading: true });
      const updated = { ...get().settings, ...newSettings };
      set({ settings: updated });
      await SecureStore.setItemAsync('camera_settings', JSON.stringify(updated));
      set({ loading: false });
    } catch (error) {
      console.error('Error saving camera settings:', error);
      set({ error: error.message, loading: false });
      throw error;
    }
  },

  // Update individual setting
  setZoomControl: async (control) => {
    try {
      await get().saveSettings({ zoomControl: control });
    } catch (error) {
      console.error('Error setting zoom control:', error);
    }
  },

  setDefaultZoom: async (zoom) => {
    try {
      await get().saveSettings({ defaultZoom: zoom });
    } catch (error) {
      console.error('Error setting default zoom:', error);
    }
  },

  setQuickTagsEnabled: async (enabled) => {
    try {
      await get().saveSettings({ quickTagsEnabled: enabled });
    } catch (error) {
      console.error('Error setting quick tags:', error);
    }
  },

  setAutoConfirm: async (enabled) => {
    try {
      await get().saveSettings({ autoConfirm: enabled });
    } catch (error) {
      console.error('Error setting auto confirm:', error);
    }
  },

  setNotesDefault: async (enabled) => {
    try {
      await get().saveSettings({ notesDefault: enabled });
    } catch (error) {
      console.error('Error setting notes default:', error);
    }
  },

  setCustomSavePath: async (path, name = null, type = null) => {
    try {
      await get().saveSettings({
        customSavePath: path,
        customSaveLocationName: name,
        customSaveLocationType: type,
      });
    } catch (error) {
      console.error('Error setting custom save path:', error);
    }
  },

  clearCustomSavePath: async () => {
    try {
      await get().saveSettings({
        customSavePath: null,
        customSaveLocationName: null,
        customSaveLocationType: null,
      });
    } catch (error) {
      console.error('Error clearing custom save path:', error);
    }
  },

  clearError: () => set({ error: null }),
}));

export default useCameraSettingsStore;
