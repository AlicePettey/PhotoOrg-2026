cd d:\Development - APPs\PhotoOrg
npx expo start# PhotoOrg - Cross-Platform Photo Organization App

A React Native + Expo application for organizing and labeling photos offline with advanced camera mode, tag templates, and project management.

## Features

### 📁 **Project Management**
- Create multiple projects to organize photos by topic, event, or category
- Each project has its own photos, labels, and collections
- Delete projects with all associated data
- Project descriptions for easy identification

### 🏷️ **Tag Templates**
- Pre-create tag templates with custom colors
- Apply templates to projects to automatically inherit tags
- Reuse tag sets across multiple projects
- Duplicate templates to create variations

### 📸 **Advanced Camera Mode**
- **Professional Photo Capture**: Full-screen camera interface for optimal viewing area
- **Quick Tag Selection**: Select tags while in camera mode to add to filenames
- **Dynamic Filenames**: Automatically includes selected tags in photo filenames
- **Photo Confirmation**: Review and confirm captured images before saving
- **Note Taking**: Add optional notes to photos (saved to project folder as text files)
- **Persistent Camera Mode**: Stay in camera mode until manually closed

#### Camera Controls
- **Zoom Control Options**:
  - Volume Keys: Use device volume buttons to zoom in/out
  - Gesture: Pinch gesture or vertical scroll to zoom
  - Both: Support both methods simultaneously
- **Zoom Indicator**: Real-time zoom percentage display
- **Minimalist UI**: Settings tucked away to maximize viewing area

### 🎯 **Photo Organization**
- Gallery view with multiple photos display
- Photo search and filtering
- Batch selection and deletion
- Thumbnails for fast loading
- Photo viewer with detailed information

### 🏷️ **Label Management**
- Create custom labels with personalized colors
- Assign labels to individual photos
- Apply labels from templates to projects
- View all photos with a specific label

### 📚 **Collections**
- Group photos into collections
- Add/remove photos from collections
- Organize by date, event, or theme
- Collection management and deletion

### 💾 **Offline Storage**
- All data stored locally on device
- No cloud upload or server dependency
- Photos stored in device documents folder
- Notes saved as text files per project
- SQLite database for metadata

### ⚙️ **Camera Settings**
- **Zoom Control Method**: Choose volume keys, gesture, or both
- **Quick Tags**: Toggle tag selection display in camera
- **Prompt for Notes**: Auto-show note input after photo capture

## Project Structure

```
PhotoOrg/
├── src/
│   ├── screens/
│   │   ├── ProjectsScreen.js          # Project management
│   │   ├── TemplatesScreen.js         # Tag template management
│   │   ├── CameraModeScreen.js        # Advanced camera mode
│   │   ├── GalleryScreen.js           # Photo gallery
│   │   ├── PhotoViewerScreen.js       # Individual photo details
│   │   ├── AddPhotosScreen.js         # Import photos
│   │   ├── OrganizeScreen.js          # Collection management
│   │   ├── LabelsScreen.js            # Label management
│   │   └── SettingsScreen.js          # App settings
│   ├── storage/
│   │   ├── database.js                # SQLite initialization
│   │   ├── projectStore.js            # Project state management
│   │   ├── photoStore.js              # Photo state management
│   │   ├── labelStore.js              # Label state management
│   │   ├── templateStore.js           # Template state management
│   │   ├── collectionStore.js         # Collection state management
│   │   └── cameraSettingsStore.js     # Camera settings state
│   └── utils/
│       └── helpers.js                 # Utility functions
├── App.js                             # Root app navigation
├── app.json                           # Expo configuration
├── package.json                       # Dependencies
└── README.md                          # This file
```

## Database Schema

### Projects
- `id` (PRIMARY KEY)
- `name` (TEXT)
- `description` (TEXT)
- `createdAt` (DATETIME)
- `updatedAt` (DATETIME)

### Photos
- `id` (TEXT PRIMARY KEY)
- `filename` (TEXT)
- `uri` (TEXT)
- `thumbnail` (TEXT)
- `project_id` (FOREIGN KEY)
- `createdAt` (DATETIME)
- `addedAt` (DATETIME)
- `size` (INTEGER)
- `width` (INTEGER)
- `height` (INTEGER)
- `metadata` (TEXT)

### Labels
- `id` (INTEGER PRIMARY KEY)
- `project_id` (FOREIGN KEY)
- `name` (TEXT)
- `color` (TEXT)
- `createdAt` (DATETIME)

### Templates
- `id` (INTEGER PRIMARY KEY)
- `name` (TEXT)
- `description` (TEXT)
- `createdAt` (DATETIME)
- `updatedAt` (DATETIME)

### Photo_Labels (Association)
- `photo_id` (FOREIGN KEY)
- `label_id` (FOREIGN KEY)
- `addedAt` (DATETIME)

### Collections
- `id` (INTEGER PRIMARY KEY)
- `project_id` (FOREIGN KEY)
- `name` (TEXT)
- `description` (TEXT)
- `createdAt` (DATETIME)
- `updatedAt` (DATETIME)

### Template_Labels (Association)
- `template_id` (FOREIGN KEY)
- `label_name` (TEXT)
- `label_color` (TEXT)
- `createdAt` (DATETIME)

## State Management

Uses **Zustand** for efficient state management:
- `useProjectStore` - Project operations
- `usePhotoStore` - Photo operations
- `useLabelStore` - Label operations
- `useTemplateStore` - Template operations
- `useCollectionStore` - Collection operations
- `useCameraSettingsStore` - Camera settings

## Permissions Required

### iOS
- 📷 Camera access for photo capture
- 📸 Photo library access for importing photos

### Android
- 📷 Camera permission
- 📸 Read/Write external storage

## Getting Started

### Prerequisites
- Node.js v18+
- npm v11+
- Expo CLI
- iOS or Android device/emulator

### Installation

1. **Install Dependencies**
```bash
npm install
```

2. **Start the Development Server**
```bash
npm start
```

3. **Run on Device**
- **iOS**: Press `i` in terminal or scan QR code with iPhone
- **Android**: Press `a` in terminal or scan QR code with Android
- **Web**: Press `w` in terminal

### Platform-Specific Setup

#### iOS
```bash
npm run ios
```

#### Android
```bash
npm run android
```

#### Web
```bash
npm run web
```

## Usage Guide

### Creating a Project

1. Go to **Projects** tab
2. Tap **+** button
3. Enter project name and optional description
4. Optionally select a tag template to inherit its tags
5. Tap **Create Project**

### Creating Tag Templates

1. Go to **Templates** tab
2. Tap **+** button
3. Enter template name
4. Add labels with custom colors
5. Tap **Create Template**

### Taking Photos in Camera Mode

1. Open a project from **Projects** tab
2. **Select Tags** (optional): Tap tags to add to filename
3. **Take Photo**: Tap center button
4. **Confirm**: Review and tap Confirm or Retake
5. **Add Note** (optional): Enter note and save
6. **Stay in Camera**: Repeat or close to exit

### Zoom Controls

- **Volume Keys**: Press volume up/down to zoom
- **Gesture**: Scroll vertically or pinch to zoom
- **Zoom Display**: Watch real-time percentage in bottom right

### Managing Photos

1. **View Gallery**: 
   - Go to **Gallery** tab
   - Browse photos in grid layout
   - Tap to view details

2. **Add Labels**:
   - Open photo
   - Tap labels to assign/remove

3. **Organize**:
   - Create collections in **Organize** tab
   - Add photos to collections

4. **Search**:
   - Use search bar in Gallery
   - Filter by filename or label

### Changing Settings

1. Go to **Settings** tab
2. **Camera Settings**:
   - Choose zoom control method
   - Enable/disable quick tags
   - Set notes prompt preference
3. Changes apply immediately

## Technical Stack

- **Framework**: React Native
- **Build Tool**: Expo
- **Navigation**: React Navigation v6
- **State Management**: Zustand
- **Database**: SQLite (expo-sqlite)
- **Permissions**: Expo Permissions
- **Camera**: Expo Camera
- **Image Processing**: Expo Image Manipulator
- **File System**: Expo File System
- **Icons**: Expo Vector Icons (MaterialCommunityIcons)
- **Storage**: Expo Secure Store

## Build for Production

### iOS
```bash
eas build --platform ios
```

### Android
```bash
eas build --platform android
```

### EAS Publish
```bash
eas update
```

## Data Privacy

- ✅ All data stored locally on device
- ✅ No cloud synchronization
- ✅ No server communication
- ✅ No analytics or tracking
- ✅ Notes stored as plain text files
- ✅ Photos and metadata in encrypted SQLite

## File Storage

```
DocumentDirectory/
├── photos/
│   ├── photo_${id}.jpg
│   └── photo_${id}_thumb.jpg
└── projects/
    ├── project_${id}/
    │   └── notes.txt
    └── project_${id}/
        └── notes.txt
```

## Performance Optimization

- Thumbnail generation for fast loading
- Lazy image loading in gallery
- Indexed database queries
- Memory-efficient image processing
- Gesture handler optimization

## Troubleshooting

### Camera Permission Denied
- iOS: Go to Settings > Privacy > Camera > PhotoOrg
- Android: Go to Settings > Apps > PhotoOrg > Permissions > Camera

### Photos Not Showing
- Check file permissions
- Ensure photos were properly imported
- Verify project has photos added

### Notes Not Saving
- Check project folder permissions
- Ensure sufficient storage space
- Verify project folder exists

### Zoom Not Working
- Check camera settings for zoom control method
- Ensure using supported device (all iOS/Android devices support volume keys)
- Try switching control method in settings

## Version History

### v1.0.0
- ✨ Initial release
- 🎯 Project management
- 🏷️ Tag templates
- 📸 Advanced camera mode
- 💾 Offline storage
- ⚙️ Configurable settings

## License

MIT License - Free to use and modify

## Contributing

Contributions welcome! Please follow the existing code style and structure.

## Support

For issues or feature requests, review the troubleshooting section or check the GitHub repository.

---

**PhotoOrg** - Take control of your photo organization. Offline. Private. Powerful.
