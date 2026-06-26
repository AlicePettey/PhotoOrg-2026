import * as SQLite from 'expo-sqlite';

const db = SQLite.openDatabaseSync('photoorg.db');

export const initDatabase = async () => {
          // Migration: recreate template_labels table with 'id' column if missing
          try {
            // Check if 'id' column exists
            const colCheck = await db.getAllAsync("PRAGMA table_info(template_labels)");
            const hasId = colCheck.some(col => col.name === 'id');
            if (!hasId) {
              // 1. Create new table
              await db.execAsync(`
                CREATE TABLE IF NOT EXISTS template_labels_new (
                  id INTEGER PRIMARY KEY AUTOINCREMENT,
                  template_id INTEGER NOT NULL,
                  label_name TEXT NOT NULL,
                  label_color TEXT,
                  createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
                  FOREIGN KEY (template_id) REFERENCES templates(id)
                );
              `);
              // 2. Copy data
              await db.execAsync(`
                INSERT INTO template_labels_new (template_id, label_name, label_color, createdAt)
                SELECT template_id, label_name, label_color, createdAt FROM template_labels;
              `);
              // 3. Drop old table
              await db.execAsync("DROP TABLE template_labels");
              // 4. Rename new table
              await db.execAsync("ALTER TABLE template_labels_new RENAME TO template_labels");
            }
          } catch (e) {
            // Ignore migration errors
          }
      // Migration: add 'id' column to template_labels if missing
      try {
        await db.execAsync("ALTER TABLE template_labels ADD COLUMN id INTEGER PRIMARY KEY AUTOINCREMENT");
      } catch (e) {
        // Ignore error if column already exists
      }
  try {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS projects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT,
        template_id INTEGER,
        storage_uri TEXT,
        notes_uri TEXT,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (template_id) REFERENCES templates(id)
      );

      CREATE TABLE IF NOT EXISTS photos (
        id TEXT PRIMARY KEY,
        filename TEXT NOT NULL,
        uri TEXT NOT NULL,
        thumbnail TEXT,
        project_id INTEGER,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        addedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        size INTEGER,
        width INTEGER,
        height INTEGER,
        metadata TEXT,
        FOREIGN KEY (project_id) REFERENCES projects(id)
      );

      CREATE TABLE IF NOT EXISTS labels (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_id INTEGER,
        name TEXT NOT NULL,
        color TEXT,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(project_id, name),
        FOREIGN KEY (project_id) REFERENCES projects(id)
      );

      CREATE TABLE IF NOT EXISTS templates (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS template_labels (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        template_id INTEGER NOT NULL,
        label_name TEXT NOT NULL,
        label_color TEXT,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (template_id) REFERENCES templates(id)
      );

      -- New table for nested templates
      CREATE TABLE IF NOT EXISTS template_children (
        parent_template_id INTEGER NOT NULL,
        child_template_id INTEGER NOT NULL,
        position INTEGER DEFAULT 0,
        PRIMARY KEY (parent_template_id, child_template_id),
        FOREIGN KEY (parent_template_id) REFERENCES templates(id),
        FOREIGN KEY (child_template_id) REFERENCES templates(id)
      );

      CREATE TABLE IF NOT EXISTS project_templates (
        project_id INTEGER NOT NULL,
        template_id INTEGER NOT NULL,
        position INTEGER DEFAULT 0,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (project_id, template_id),
        FOREIGN KEY (project_id) REFERENCES projects(id),
        FOREIGN KEY (template_id) REFERENCES templates(id)
      );

      CREATE TABLE IF NOT EXISTS photo_labels (
        photo_id TEXT NOT NULL,
        label_id INTEGER NOT NULL,
        addedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (photo_id, label_id),
        FOREIGN KEY (photo_id) REFERENCES photos(id),
        FOREIGN KEY (label_id) REFERENCES labels(id)
      );

      CREATE TABLE IF NOT EXISTS collections (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_id INTEGER,
        name TEXT NOT NULL,
        description TEXT,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (project_id) REFERENCES projects(id)
      );

      CREATE TABLE IF NOT EXISTS collection_photos (
        collection_id INTEGER NOT NULL,
        photo_id TEXT NOT NULL,
        addedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (collection_id, photo_id),
        FOREIGN KEY (collection_id) REFERENCES collections(id),
        FOREIGN KEY (photo_id) REFERENCES photos(id)
      );

      CREATE INDEX IF NOT EXISTS idx_photos_createdAt ON photos(createdAt);
      CREATE INDEX IF NOT EXISTS idx_photos_addedAt ON photos(addedAt);
      CREATE INDEX IF NOT EXISTS idx_photos_project_id ON photos(project_id);
      CREATE INDEX IF NOT EXISTS idx_labels_project_id ON labels(project_id);
      CREATE INDEX IF NOT EXISTS idx_labels_name ON labels(name);
      CREATE INDEX IF NOT EXISTS idx_collections_project_id ON collections(project_id);
    `);
    console.log('Database initialized successfully');
  } catch (error) {
    console.error('Database initialization error:', error);
  }
};

export const getDatabase = () => db;

// Migration function to add template_id to projects if it doesn't exist
// and migrate to project_templates many-to-many relationship
export const runMigrations = async () => {
  try {
    // Check if template_id column exists in projects table
    const projectTableInfo = await db.getAllAsync('PRAGMA table_info(projects)');
    const hasTemplateId = projectTableInfo.some((col) => col.name === 'template_id');
    
    if (!hasTemplateId) {
      console.log('Running migration: Adding template_id to projects...');
      await db.runAsync('ALTER TABLE projects ADD COLUMN template_id INTEGER');
      console.log('Migration 1 completed: Added template_id');
    }

    const hasStorageUri = projectTableInfo.some((col) => col.name === 'storage_uri');
    if (!hasStorageUri) {
      await db.runAsync('ALTER TABLE projects ADD COLUMN storage_uri TEXT');
    }

    const hasNotesUri = projectTableInfo.some((col) => col.name === 'notes_uri');
    if (!hasNotesUri) {
      await db.runAsync('ALTER TABLE projects ADD COLUMN notes_uri TEXT');
    }

    // Check if project_templates table exists
    const tables = await db.getAllAsync(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='project_templates'"
    );
    
    if (tables.length === 0) {
      console.log('Running migration: Creating project_templates table and migrating data...');
      
      // Create project_templates table
      await db.runAsync(`
        CREATE TABLE IF NOT EXISTS project_templates (
          project_id INTEGER NOT NULL,
          template_id INTEGER NOT NULL,
          position INTEGER DEFAULT 0,
          createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (project_id, template_id),
          FOREIGN KEY (project_id) REFERENCES projects(id),
          FOREIGN KEY (template_id) REFERENCES templates(id)
        )
      `);

      // Migrate existing template_id values to project_templates
      const projectsWithTemplates = await db.getAllAsync(
        'SELECT id, template_id FROM projects WHERE template_id IS NOT NULL'
      );

      for (const project of projectsWithTemplates) {
        await db.runAsync(
          'INSERT OR IGNORE INTO project_templates (project_id, template_id, position) VALUES (?, ?, ?)',
          [project.id, project.template_id, 0]
        );
      }

      console.log('Migration 2 completed: Migrated templates to project_templates');
    }
  } catch (error) {
    console.error('Migration error:', error);
    // Ignore errors if columns/tables already exist
  }
};export default db;
