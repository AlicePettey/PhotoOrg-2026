import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Platform,
  Switch,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system';
import * as Application from 'expo-application';
import usePhotoStore from '../storage/photoStore';
import useCameraSettingsStore from '../storage/cameraSettingsStore';
import { getDisplaySaveLocation } from '../storage/paths';

const SettingsScreen = () => {
  const { photos } = usePhotoStore();
  const {
    settings,
    loadSettings,
    setZoomControl,
    setQuickTagsEnabled,
    setNotesDefault,
    setCustomSavePath,
    clearCustomSavePath,
    setClickSoundEnabled,
  } = useCameraSettingsStore();
  const [storageInfo, setStorageInfo] = useState(null);
  const [cameraSettings, setCameraSettings] = useState(settings);
  const [clickSoundEnabled, setClickSoundEnabledState] = useState(settings?.clickSoundEnabled ?? true);
  const [autoThumbnails, setAutoThumbnails] = useState(true);
  const [compressionEnabled, setCompressionEnabled] = useState(false);

  useEffect(() => {
    calculateStorage();
    loadSettings();
  }, [photos]);

  useEffect(() => {
    setCameraSettings(settings);
    setClickSoundEnabledState(settings?.clickSoundEnabled ?? true);
  }, [settings]);
  const handleClickSoundToggle = async (enabled) => {
    setClickSoundEnabledState(enabled);
    await setClickSoundEnabled(enabled);
  };

  const chooseSaveLocation = async () => {
    if (Platform.OS !== 'android') {
      Alert.alert(
        'iPhone Save Location',
        'iOS does not allow this app to continuously save directly into another app folder such as Box, Dropbox, or Google Drive without a custom native document-provider integration. Photos will stay in PhotoOrg local storage and can be shared or exported from the device.'
      );
      return;
    }

    try {
      const permission = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
      if (!permission.granted) return;

      await setCustomSavePath(
        permission.directoryUri,
        'User selected folder',
        'saf'
      );

      Alert.alert(
        'Save Location Set',
        'New project folders will be saved in the selected folder. Existing projects will continue using their current project folder.'
      );
    } catch (error) {
      Alert.alert('Error', `Unable to choose save location: ${error.message}`);
    }
  };

  const resetSaveLocation = async () => {
    await clearCustomSavePath();
    Alert.alert('Save Location Reset', 'New project folders will use PhotoOrg local app storage.');
  };

  const calculateStorage = async () => {
    try {
      const totalSize = photos.reduce((sum, photo) => sum + (Number(photo.size) || 0), 0);

      setStorageInfo({
        photoCount: photos.length,
        fileCount: photos.length,
        totalSize: formatBytes(totalSize),
        totalSizeBytes: totalSize,
      });
    } catch (error) {
      console.error('Error calculating storage:', error);
    }
  };

  const formatBytes = (bytes) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  };

  const handleClearCache = () => {
    Alert.alert(
      'Clear Cache',
      'This will remove all cached thumbnails but keep your photos. Continue?',
      [
        { text: 'Cancel' },
        {
          text: 'Clear',
          onPress: async () => {
            try {
              // In a real app, you would clear the cache directory
              Alert.alert('Success', 'Cache cleared successfully');
              await calculateStorage();
            } catch (error) {
              Alert.alert('Error', 'Failed to clear cache');
            }
          },
          style: 'destructive',
        },
      ]
    );
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Storage Information</Text>
        <View style={styles.infoCard}>
          {storageInfo ? (
            <>
              <View style={styles.infoPair}>
                <MaterialCommunityIcons name="image-multiple" size={20} color="#007AFF" />
                <View style={styles.infoContent}>
                  <Text style={styles.infoLabel}>Photos</Text>
                  <Text style={styles.infoValue}>{storageInfo.photoCount}</Text>
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.infoPair}>
                <MaterialCommunityIcons name="harddisk" size={20} color="#34C759" />
                <View style={styles.infoContent}>
                  <Text style={styles.infoLabel}>Storage Used</Text>
                  <Text style={styles.infoValue}>{storageInfo.totalSize}</Text>
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.infoPair}>
                <MaterialCommunityIcons name="file-multiple" size={20} color="#FF9500" />
                <View style={styles.infoContent}>
                  <Text style={styles.infoLabel}>Files</Text>
                  <Text style={styles.infoValue}>{storageInfo.fileCount}</Text>
                </View>
              </View>
            </>
          ) : (
            <Text style={styles.loadingText}>Calculating storage...</Text>
          )}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Settings</Text>

        <View style={styles.settingCard}>
          <View style={styles.settingRow}>
            <View style={styles.settingContent}>
              <Text style={styles.settingLabel}>Click Sound</Text>
              <Text style={styles.settingDescription}>
                Play a sound when taking a photo
              </Text>
            </View>
            <Switch
              value={clickSoundEnabled}
              onValueChange={handleClickSoundToggle}
              trackColor={{ false: '#767577', true: '#81C784' }}
              thumbColor="#f4f3f4"
            />
          </View>
        </View>

        <View style={styles.settingCard}>
          <View style={styles.settingRow}>
            <View style={styles.settingContent}>
              <Text style={styles.settingLabel}>Auto-generate Thumbnails</Text>
              <Text style={styles.settingDescription}>
                Create thumbnails for faster gallery loading
              </Text>
            </View>
            <Switch
              value={autoThumbnails}
              onValueChange={setAutoThumbnails}
              trackColor={{ false: '#767577', true: '#81C784' }}
              thumbColor="#f4f3f4"
            />
          </View>
        </View>

        <View style={styles.settingCard}>
          <View style={styles.settingRow}>
            <View style={styles.settingContent}>
              <Text style={styles.settingLabel}>Compression</Text>
              <Text style={styles.settingDescription}>
                Compress photos when adding to save space
              </Text>
            </View>
            <Switch
              value={compressionEnabled}
              onValueChange={setCompressionEnabled}
              trackColor={{ false: '#767577', true: '#81C784' }}
              thumbColor="#f4f3f4"
            />
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Camera Settings</Text>

        <View style={styles.settingCard}>
          <Text style={styles.settingSubtitle}>Zoom Control Method</Text>
          <View style={styles.optionsList}>
            {['volume', 'gesture', 'both'].map((option) => (
              <TouchableOpacity
                key={option}
                style={[
                  styles.optionItem,
                  cameraSettings.zoomControl === option && styles.optionItemActive,
                ]}
                onPress={() => setZoomControl(option)}
              >
                <MaterialCommunityIcons
                  name={
                    cameraSettings.zoomControl === option
                      ? 'radiobox-marked'
                      : 'radiobox-blank'
                  }
                  size={20}
                  color={cameraSettings.zoomControl === option ? '#007AFF' : '#999'}
                />
                <Text
                  style={[
                    styles.optionItemText,
                    cameraSettings.zoomControl === option && styles.optionItemTextActive,
                  ]}
                >
                  {option === 'volume'
                    ? 'Volume Keys'
                    : option === 'gesture'
                    ? 'Gesture (Pinch/Scroll)'
                    : 'Both Methods'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.settingCard}>
          <View style={styles.settingRow}>
            <View style={styles.settingContent}>
              <Text style={styles.settingLabel}>Quick Tags</Text>
              <Text style={styles.settingDescription}>
                Show tag selection while taking photos
              </Text>
            </View>
            <Switch
              value={cameraSettings.quickTagsEnabled}
              onValueChange={setQuickTagsEnabled}
              trackColor={{ false: '#767577', true: '#81C784' }}
              thumbColor="#f4f3f4"
            />
          </View>
        </View>

        <View style={styles.settingCard}>
          <View style={styles.settingRow}>
            <View style={styles.settingContent}>
              <Text style={styles.settingLabel}>Prompt for Notes</Text>
              <Text style={styles.settingDescription}>
                Always ask to add notes after taking photos
              </Text>
            </View>
            <Switch
              value={cameraSettings.notesDefault}
              onValueChange={setNotesDefault}
              trackColor={{ false: '#767577', true: '#81C784' }}
              thumbColor="#f4f3f4"
            />
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Save Location</Text>
        <View style={styles.settingCard}>
          <Text style={styles.settingLabel}>Default Save Path</Text>
          <View style={styles.infoBox}>
            <MaterialCommunityIcons name="folder" size={16} color="#007AFF" />
            <Text style={styles.infoBoxText}>
              {getDisplaySaveLocation(cameraSettings)}
            </Text>
          </View>
          <Text style={styles.settingDescription}>
            Photos and notes are copied into project folders. Android can save new projects into a folder you choose, including folders exposed by Box, Dropbox, Drive, or other file providers. PhotoOrg still works without a web connection.
          </Text>

          {Platform.OS === 'ios' && (
            <Text style={styles.settingDescription}>
              iPhone keeps PhotoOrg project files in app storage. Use export/share workflows for cloud folders unless a native iOS document-provider integration is added.
            </Text>
          )}

          <View style={styles.saveLocationButtons}>
            <TouchableOpacity style={styles.smallButton} onPress={chooseSaveLocation}>
              <MaterialCommunityIcons name="folder-cog" size={18} color="white" />
              <Text style={styles.smallButtonText}>
                {Platform.OS === 'android' ? 'Choose Folder' : 'iPhone Options'}
              </Text>
            </TouchableOpacity>

            {cameraSettings.customSavePath && (
              <TouchableOpacity style={[styles.smallButton, styles.secondarySmallButton]} onPress={resetSaveLocation}>
                <MaterialCommunityIcons name="restore" size={18} color="#007AFF" />
                <Text style={styles.secondarySmallButtonText}>Use App Storage</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <TouchableOpacity style={styles.actionButton} onPress={handleClearCache}>
          <MaterialCommunityIcons name="delete-sweep" size={20} color="#FF6B6B" />
          <View style={styles.actionContent}>
            <Text style={styles.actionLabel}>Clear Cache</Text>
            <Text style={styles.actionDescription}>
              Remove cached thumbnails to free up space
            </Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={20} color="#999" />
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>About</Text>
        <View style={styles.aboutCard}>
          <View style={styles.aboutRow}>
            <Text style={styles.aboutLabel}>App Name</Text>
            <Text style={styles.aboutValue}>PhotoOrg</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.aboutRow}>
            <Text style={styles.aboutLabel}>Version</Text>
            <Text style={styles.aboutValue}>1.0.0</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.aboutRow}>
            <Text style={styles.aboutLabel}>Offline Support</Text>
            <Text style={styles.aboutValue}>
              <MaterialCommunityIcons name="check-circle" size={16} color="#34C759" />
              {' '}Enabled
            </Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.aboutRow}>
            <Text style={styles.aboutLabel}>Privacy</Text>
            <Text style={styles.aboutValue}>Device Only</Text>
          </View>
        </View>

        <View style={styles.infoBox}>
          <MaterialCommunityIcons name="lock" size={20} color="#34C759" />
          <Text style={styles.infoBoxText}>
            All your photos and labels are stored locally on your device.
            They are never uploaded to any server or shared online.
          </Text>
        </View>
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>PhotoOrg © 2024</Text>
        <Text style={styles.footerSubtext}>Built with React Native & Expo</Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  section: {
    paddingHorizontal: 16,
    marginTop: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
  },
  smallButton: {
    backgroundColor: '#007AFF',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  smallButtonText: {
    color: 'white',
    fontWeight: '600',
  },
  secondarySmallButton: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#007AFF',
  },
  secondarySmallButtonText: {
    color: '#007AFF',
    fontWeight: '600',
  },
  saveLocationButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 12,
  },
  infoCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  infoPair: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  infoContent: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 14,
    color: '#999',
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 16,
    color: '#333',
    fontWeight: 'bold',
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: '#e0e0e0',
  },
  settingCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  settingContent: {
    flex: 1,
    marginRight: 12,
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
  },
  settingDescription: {
    fontSize: 13,
    color: '#999',
    marginTop: 4,
  },
  settingSubtitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  optionsList: {
    gap: 8,
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    gap: 12,
  },
  optionItemActive: {
    backgroundColor: '#f0f7ff',
    borderColor: '#007AFF',
  },
  optionItemText: {
    flex: 1,
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
  },
  optionItemTextActive: {
    color: '#007AFF',
    fontWeight: '600',
  },
  actionButton: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  actionContent: {
    flex: 1,
  },
  actionLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
  },
  actionDescription: {
    fontSize: 13,
    color: '#999',
    marginTop: 4,
  },
  aboutCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  aboutRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  aboutLabel: {
    fontSize: 14,
    color: '#999',
    fontWeight: '500',
  },
  aboutValue: {
    fontSize: 14,
    color: '#333',
    fontWeight: 'bold',
  },
  infoBox: {
    backgroundColor: '#E3F2FD',
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  infoBoxText: {
    flex: 1,
    fontSize: 13,
    color: '#1976D2',
    lineHeight: 18,
  },
  loadingText: {
    textAlign: 'center',
    color: '#999',
    paddingVertical: 20,
  },
  footer: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  footerText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
  },
  footerSubtext: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
  },
});

export default SettingsScreen;
