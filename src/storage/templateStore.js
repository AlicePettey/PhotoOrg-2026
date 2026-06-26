import { create } from 'zustand';
import { getDatabase } from './database';

const useTemplateStore = create((set, get) => ({
  templates: [],
  loading: false,
  error: null,

  // Export templates and tags to file
  exportTemplatesTags: async () => {
    try {
      set({ loading: true });
      const db = getDatabase();
      const templates = await db.getAllAsync('SELECT * FROM templates ORDER BY name ASC');

      let exportText = '';
      for (const template of templates) {
        exportText += `Template: ${template.name}\n`;
        exportText += `Description: ${template.description || ''}\n`;

        const labels = await db.getAllAsync(
          'SELECT label_name as name FROM template_labels WHERE template_id = ? ORDER BY label_name ASC',
          [template.id]
        );

        if (labels && labels.length > 0) {
          exportText += 'Tags: ' + labels.map((l) => l.name).join(', ') + '\n';
        } else {
          exportText += 'Tags: None\n';
        }
        exportText += '\n';
      }

      const FileSystem = require('expo-file-system');
      const fileName = 'TEMPLATES - TAGS.txt';
      const baseDir = FileSystem.documentDirectory;
      const filePath = baseDir + fileName;

      await FileSystem.writeAsStringAsync(filePath, exportText);
      set({ loading: false });
      return filePath;
    } catch (error) {
      console.error('Error exporting templates/tags:', error);
      set({ error: error.message, loading: false });
      throw error;
    }
  },

  // Load all templates with labels and child templates
  loadTemplates: async () => {
    set({ loading: true });
    try {
      const db = getDatabase();
      const templates = await db.getAllAsync('SELECT * FROM templates ORDER BY name ASC');

      const templatesWithDetails = await Promise.all(
        templates.map(async (template) => {
          const labels = await db.getAllAsync(
            'SELECT id, label_name as name, label_color as color FROM template_labels WHERE template_id = ? ORDER BY label_name ASC',
            [template.id]
          );

          const children = await db.getAllAsync(
            'SELECT child_template_id FROM template_children WHERE parent_template_id = ? ORDER BY position ASC',
            [template.id]
          );

          return {
            ...template,
            labels: labels || [],
            childTemplateIds: (children || []).map((c) => c.child_template_id),
          };
        })
      );

      set({ templates: templatesWithDetails || [], loading: false });
    } catch (error) {
      console.error('Error loading templates:', error);
      set({ error: error.message, loading: false });
    }
  },

  // Create a new template (with optional child templates)
  createTemplate: async (name, description = '', labels = [], childTemplateIds = []) => {
    try {
      set({ loading: true });
      const db = getDatabase();

      const result = await db.runAsync(
        'INSERT INTO templates (name, description) VALUES (?, ?)',
        [name, description]
      );

      const templateId = result.lastInsertRowId;

      // Add labels
      for (const label of labels) {
        // label may be {id,name,color} from UI; DB assigns its own id, so we ignore label.id here
        await db.runAsync(
          'INSERT OR IGNORE INTO template_labels (template_id, label_name, label_color) VALUES (?, ?, ?)',
          [templateId, label.name, label.color || '#007AFF']
        );
      }

      // Add child templates
      for (let i = 0; i < childTemplateIds.length; i++) {
        await db.runAsync(
          'INSERT INTO template_children (parent_template_id, child_template_id, position) VALUES (?, ?, ?)',
          [templateId, childTemplateIds[i], i]
        );
      }

      await get().loadTemplates();
      set({ loading: false });
      return templateId;
    } catch (error) {
      console.error('Error creating template:', error);
      set({ error: error.message, loading: false });
      throw error;
    }
  },

  // Get template details with labels and child templates
  getTemplate: async (templateId) => {
    try {
      const db = getDatabase();

      const template = await db.getFirstAsync('SELECT * FROM templates WHERE id = ?', [templateId]);
      if (!template) return null;

      // IMPORTANT: include id here (matches loadTemplates)
      const labels = await db.getAllAsync(
        'SELECT id, label_name as name, label_color as color FROM template_labels WHERE template_id = ? ORDER BY label_name ASC',
        [templateId]
      );

      const children = await db.getAllAsync(
        'SELECT child_template_id FROM template_children WHERE parent_template_id = ? ORDER BY position ASC',
        [templateId]
      );

      return {
        ...template,
        labels: labels || [],
        childTemplateIds: (children || []).map((c) => c.child_template_id),
      };
    } catch (error) {
      console.error('Error getting template:', error);
      throw error;
    }
  },

  // Add a child template
  addChildTemplate: async (parentTemplateId, childTemplateId, position = 0) => {
    try {
      const db = getDatabase();
      await db.runAsync(
        'INSERT OR IGNORE INTO template_children (parent_template_id, child_template_id, position) VALUES (?, ?, ?)',
        [parentTemplateId, childTemplateId, position]
      );
      await get().loadTemplates();
    } catch (error) {
      console.error('Error adding child template:', error);
      throw error;
    }
  },

  // Remove a child template
  removeChildTemplate: async (parentTemplateId, childTemplateId) => {
    try {
      const db = getDatabase();
      await db.runAsync(
        'DELETE FROM template_children WHERE parent_template_id = ? AND child_template_id = ?',
        [parentTemplateId, childTemplateId]
      );
      await get().loadTemplates();
    } catch (error) {
      console.error('Error removing child template:', error);
      throw error;
    }
  },

  // Delete a template
  deleteTemplate: async (templateId) => {
    try {
      set({ loading: true });
      const db = getDatabase();

      // Remove template labels
      await db.runAsync('DELETE FROM template_labels WHERE template_id = ?', [templateId]);

      // Remove any child relationships where this template is parent OR child
      await db.runAsync('DELETE FROM template_children WHERE parent_template_id = ?', [templateId]);
      await db.runAsync('DELETE FROM template_children WHERE child_template_id = ?', [templateId]);

      // Delete template row
      await db.runAsync('DELETE FROM templates WHERE id = ?', [templateId]);

      await get().loadTemplates();
      set({ loading: false });
    } catch (error) {
      console.error('Error deleting template:', error);
      set({ error: error.message, loading: false });
      throw error;
    }
  },

  // Update template
  updateTemplate: async (templateId, name, description) => {
    try {
      set({ loading: true });
      const db = getDatabase();

      await db.runAsync(
        'UPDATE templates SET name = ?, description = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
        [name, description, templateId]
      );

      await get().loadTemplates();
      set({ loading: false });
    } catch (error) {
      console.error('Error updating template:', error);
      set({ error: error.message, loading: false });
      throw error;
    }
  },

  // Add label to template (name/color) - DB generates label id
  addLabelToTemplate: async (templateId, labelName, labelColor = '#007AFF') => {
    try {
      const db = getDatabase();

      const result = await db.runAsync(
        'INSERT OR IGNORE INTO template_labels (template_id, label_name, label_color) VALUES (?, ?, ?)',
        [templateId, labelName, labelColor]
      );

      // If inserted, return id (handy, not required)
      return result?.lastInsertRowId ?? null;
    } catch (error) {
      console.error('Error adding label to template:', error);
      throw error;
    }
  },

  /**
   * Remove label from template
   * Prefer calling with labelId (number/string).
   * Backward compatible: if you pass a non-numeric string, it will be treated as labelName.
   */
  removeLabelFromTemplate: async (templateId, labelIdOrName) => {
    try {
      const db = getDatabase();

      const val = labelIdOrName;

      // If it's a number or numeric string => treat as label.id
      const asNumber = Number(val);
      const isId =
        typeof val === 'number' ||
        (typeof val === 'string' && val.trim() !== '' && Number.isFinite(asNumber));

      if (isId) {
        await db.runAsync(
          'DELETE FROM template_labels WHERE template_id = ? AND id = ?',
          [templateId, asNumber]
        );
      } else {
        // Legacy path: delete by name
        await db.runAsync(
          'DELETE FROM template_labels WHERE template_id = ? AND label_name = ?',
          [templateId, String(val)]
        );
      }
    } catch (error) {
      console.error('Error removing label from template:', error);
      throw error;
    }
  },

  // Duplicate a template (include child templates too)
  duplicateTemplate: async (templateId, newName) => {
    try {
      set({ loading: true });

      const template = await get().getTemplate(templateId);
      if (!template) throw new Error('Template not found');

      const newId = await get().createTemplate(
        newName,
        template.description,
        template.labels,             // ok: {id,name,color} → createTemplate ignores id
        template.childTemplateIds || []
      );

      set({ loading: false });
      return newId;
    } catch (error) {
      console.error('Error duplicating template:', error);
      set({ error: error.message, loading: false });
      throw error;
    }
  },

  clearError: () => set({ error: null }),
}));

export default useTemplateStore;