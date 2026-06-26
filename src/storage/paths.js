import * as FileSystem from 'expo-file-system';

const ensureTrailingSlash = (path) => (path.endsWith('/') ? path : `${path}/`);

export const getBaseDir = () => ensureTrailingSlash(FileSystem.documentDirectory);

export const getGlobalPhotosDir = () => `${getBaseDir()}PhotoOrg/photos/`;
export const getProjectRootDir = (projectId) => `${getBaseDir()}PhotoOrg/project_${projectId}/`;
export const getProjectPhotosDir = (projectId) => `${getProjectRootDir(projectId)}photos/`;
export const getProjectNotesFile = (projectId) => `${getProjectRootDir(projectId)}notes.txt`;

export const getDefaultSaveLocation = () => `${getBaseDir()}PhotoOrg/`;

export const getDisplaySaveLocation = (settings) => {
  if (settings?.customSaveLocationName) return settings.customSaveLocationName;
  if (settings?.customSavePath) return settings.customSavePath;
  return getDefaultSaveLocation();
};
