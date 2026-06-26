import { create } from 'zustand';
import * as FileSystem from 'expo-file-system';
import { getDatabase, runMigrations } from './database';
import { getProjectRootDir } from './paths';

const useProjectStore = create((set, get) => ({
  projects: [],
  currentProjectId: null,
  loading: false,
  error: null,

  // Load all projects
  loadProjects: async () => {
    set({ loading: true });
    try {
      // Ensure migrations have run before querying template_id
      await runMigrations();
      
      const db = getDatabase();
      const result = await db.getAllAsync(
        `SELECT p.id, p.name, p.description, p.template_id, p.createdAt, p.updatedAt, COUNT(ph.id) as photo_count 
         FROM projects p
         LEFT JOIN photos ph ON p.id = ph.project_id
         GROUP BY p.id
         ORDER BY p.updatedAt DESC`
      );
      set({ projects: result || [], loading: false });
    } catch (error) {
      console.error('Error loading projects:', error);
      set({ error: error.message, loading: false });
    }
  },

  // Create a new project
  createProject: async (name, description = '', templateIds = null) => {
    try {
      set({ loading: true });
      const db = getDatabase();
      const project = await db.getFirstAsync('SELECT storage_uri FROM projects WHERE id = ?', [projectId]);
      
      // Insert project without template_id (use many-to-many instead)
      const result = await db.runAsync(
        'INSERT INTO projects (name, description) VALUES (?, ?)',
        [name, description]
      );

      const projectId = result.lastInsertRowId;

      // Add templates via project_templates if provided
      if (templateIds && Array.isArray(templateIds) && templateIds.length > 0) {
        for (let i = 0; i < templateIds.length; i++) {
          await db.runAsync(
            'INSERT OR IGNORE INTO project_templates (project_id, template_id, position) VALUES (?, ?, ?)',
            [projectId, templateIds[i], i]
          );
        }
      } else if (templateIds && !Array.isArray(templateIds)) {
        // Support single template ID for backwards compatibility
        await db.runAsync(
          'INSERT OR IGNORE INTO project_templates (project_id, template_id, position) VALUES (?, ?, ?)',
          [projectId, templateIds, 0]
        );
      }

      await get().loadProjects();
      set({ loading: false });
      return projectId;
    } catch (error) {
      console.error('Error creating project:', error);
      set({ error: error.message, loading: false });
      throw error;
    }
  },

  // Set current project
  setCurrentProject: (projectId) => {
    set({ currentProjectId: projectId });
  },

  // Get current project
  getCurrentProject: async () => {
    const { currentProjectId } = get();
    if (!currentProjectId) return null;

    try {
      const db = getDatabase();
      const project = await db.getFirstAsync(
        'SELECT * FROM projects WHERE id = ?',
        [currentProjectId]
      );
      return project;
    } catch (error) {
      console.error('Error getting current project:', error);
      throw error;
    }
  },

  // Get project details
  getProject: async (projectId) => {
    try {
      const db = getDatabase();
      
      const project = await db.getFirstAsync(
        'SELECT * FROM projects WHERE id = ?',
        [projectId]
      );

      if (!project) return null;

      const photos = await db.getAllAsync(
        'SELECT COUNT(*) as count FROM photos WHERE project_id = ?',
        [projectId]
      );

      const labels = await db.getAllAsync(
        'SELECT * FROM labels WHERE project_id = ? ORDER BY name',
        [projectId]
      );

      return {
        ...project,
        photo_count: photos[0]?.count || 0,
        labels,
      };
    } catch (error) {
      console.error('Error getting project:', error);
      throw error;
    }
  },

  // Delete a project
  deleteProject: async (projectId) => {
    try {
      set({ loading: true });
      const db = getDatabase();
      
      // Get all photos in project
      const photos = await db.getAllAsync(
        'SELECT id FROM photos WHERE project_id = ?',
        [projectId]
      );

      // Delete photo associations and files
      for (const photo of photos) {
        await db.runAsync('DELETE FROM photo_labels WHERE photo_id = ?', [photo.id]);
        await db.runAsync('DELETE FROM collection_photos WHERE photo_id = ?', [photo.id]);
      }

      // Delete photos
      await db.runAsync('DELETE FROM photos WHERE project_id = ?', [projectId]);

      // Delete collections
      const collections = await db.getAllAsync(
        'SELECT id FROM collections WHERE project_id = ?',
        [projectId]
      );

      for (const collection of collections) {
        await db.runAsync('DELETE FROM collection_photos WHERE collection_id = ?', [collection.id]);
      }

      await db.runAsync('DELETE FROM collections WHERE project_id = ?', [projectId]);

      // Delete project
      await db.runAsync('DELETE FROM projects WHERE id = ?', [projectId]);

      try {
        await FileSystem.deleteAsync(project?.storage_uri || getProjectRootDir(projectId), { idempotent: true });
      } catch (fileError) {
        console.warn('Error deleting project files:', fileError);
      }

      if (get().currentProjectId === projectId) {
        set({ currentProjectId: null });
      }

      await get().loadProjects();
      set({ loading: false });
    } catch (error) {
      console.error('Error deleting project:', error);
      set({ error: error.message, loading: false });
      throw error;
    }
  },

  // Update project
  updateProject: async (projectId, name, description) => {
    try {
      set({ loading: true });
      const db = getDatabase();
      
      await db.runAsync(
        'UPDATE projects SET name = ?, description = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
        [name, description, projectId]
      );

      await get().loadProjects();
      set({ loading: false });
    } catch (error) {
      console.error('Error updating project:', error);
      set({ error: error.message, loading: false });
      throw error;
    }
  },

  // Get project photos
  getProjectPhotos: async (projectId) => {
    try {
      const db = getDatabase();
      
      const result = await db.getAllAsync(
        'SELECT * FROM photos WHERE project_id = ? ORDER BY createdAt DESC',
        [projectId]
      );

      return result || [];
    } catch (error) {
      console.error('Error getting project photos:', error);
      throw error;
    }
  },

  // Get project labels (from all templates)
  getProjectLabels: async (projectId) => {
    try {
      // Ensure migrations have run
      await runMigrations();
      
      const db = getDatabase();
      
      // Get all templates for this project
      const result = await db.getAllAsync(
        `SELECT DISTINCT tl.label_name as name, tl.label_color as color 
         FROM project_templates pt
         JOIN template_labels tl ON pt.template_id = tl.template_id
         WHERE pt.project_id = ? 
         ORDER BY tl.label_name ASC`,
        [projectId]
      );

      return result || [];
    } catch (error) {
      console.error('Error getting project labels:', error);
      return [];
    }
  },

  // Get all templates for a project (in order) with their labels
  getProjectTemplates: async (projectId) => {
    try {
      await runMigrations();
      
      const db = getDatabase();
      
      const result = await db.getAllAsync(
        `SELECT t.id, t.name, t.description, t.createdAt, t.updatedAt,
                COUNT(DISTINCT tl.label_name) as label_count
         FROM project_templates pt
         JOIN templates t ON pt.template_id = t.id
         LEFT JOIN template_labels tl ON t.id = tl.template_id
         WHERE pt.project_id = ?
         GROUP BY t.id
         ORDER BY pt.position ASC`,
        [projectId]
      );

      // Fetch labels for each template
      const templatesWithLabels = await Promise.all(
        (result || []).map(async (template) => {
          const labels = await db.getAllAsync(
            'SELECT label_name as name, label_color as color FROM template_labels WHERE template_id = ? ORDER BY label_name ASC',
            [template.id]
          );
          return { ...template, labels: labels || [] };
        })
      );

      return templatesWithLabels || [];
    } catch (error) {
      console.error('Error getting project templates:', error);
      return [];
    }
  },

  // Add a template to a project
  addTemplateToProject: async (projectId, templateId) => {
    try {
      set({ loading: true });
      const db = getDatabase();
      
      // Get the current max position
      const maxPosResult = await db.getAllAsync(
        'SELECT MAX(position) as max_pos FROM project_templates WHERE project_id = ?',
        [projectId]
      );
      
      const nextPosition = (maxPosResult[0]?.max_pos ?? -1) + 1;
      
      await db.runAsync(
        'INSERT OR IGNORE INTO project_templates (project_id, template_id, position) VALUES (?, ?, ?)',
        [projectId, templateId, nextPosition]
      );

      set({ loading: false });
    } catch (error) {
      console.error('Error adding template to project:', error);
      set({ error: error.message, loading: false });
      throw error;
    }
  },

  // Remove a template from a project
  removeTemplateFromProject: async (projectId, templateId) => {
    try {
      set({ loading: true });
      const db = getDatabase();
      
      await db.runAsync(
        'DELETE FROM project_templates WHERE project_id = ? AND template_id = ?',
        [projectId, templateId]
      );

      // Reorder positions to fill gaps
      const templates = await db.getAllAsync(
        'SELECT template_id FROM project_templates WHERE project_id = ? ORDER BY position ASC',
        [projectId]
      );

      for (let i = 0; i < templates.length; i++) {
        await db.runAsync(
          'UPDATE project_templates SET position = ? WHERE project_id = ? AND template_id = ?',
          [i, projectId, templates[i].template_id]
        );
      }

      set({ loading: false });
    } catch (error) {
      console.error('Error removing template from project:', error);
      set({ error: error.message, loading: false });
      throw error;
    }
  },

  clearError: () => set({ error: null }),
}));

export default useProjectStore;
