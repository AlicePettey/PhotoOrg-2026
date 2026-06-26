import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  Image,
  Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import usePhotoStore from '../storage/photoStore';
import useProjectStore from '../storage/projectStore';

const AddPhotosScreen = () => {
  const { addPhotos, loading } = usePhotoStore();
  const { currentProjectId } = useProjectStore();
  const [selectedPhotos, setSelectedPhotos] = useState([]);
  const [cameraPermission, setCameraPermission] = useState(null);
  const [libraryPermission, setLibraryPermission] = useState(null);

  const requestCameraPermission = async () => {
    try {
      if (Platform.OS === 'ios') {
        const cameraStatus = await ImagePicker.requestCameraPermissionsAsync();
        setCameraPermission(cameraStatus.status);
        return cameraStatus.status === 'granted';
      } else {
        return true;
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to request camera permission');
      return false;
    }
  };

  const requestLibraryPermission = async () => {
    try {
      if (Platform.OS === 'ios') {
        const libraryStatus = await ImagePicker.requestMediaLibraryPermissionsAsync();
        setLibraryPermission(libraryStatus.status);
        return libraryStatus.status === 'granted';
      } else {
        return true;
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to request library permission');
      return false;
    }
  };

  const pickImages = async () => {
    try {
      const hasPermission = await requestLibraryPermission();
      if (!hasPermission) {
        Alert.alert(
          'Permission Denied',
          'PhotoOrg needs access to your photo library to add photos. Please enable it in settings.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: [ImagePicker.MediaType.Image],
        allowsMultiple: true,
        quality: 0.8,
      });

      if (!result.canceled) {
        const uris = result.assets.map((asset) => asset.uri);
        setSelectedPhotos([...selectedPhotos, ...uris]);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to pick images: ' + error.message);
    }
  };

  const takePhoto = async () => {
    try {
      const hasPermission = await requestCameraPermission();
      if (!hasPermission) {
        Alert.alert(
          'Permission Denied',
          'PhotoOrg needs camera access to take photos. Please enable it in settings.'
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: [ImagePicker.MediaType.Image],
        allowsEditing: false,
        quality: 0.8,
        cameraType: ImagePicker.CameraType.back,
      });

      if (!result.canceled) {
        setSelectedPhotos([...selectedPhotos, result.assets[0].uri]);
      }
    } catch (error) {
      if (error.message === 'Camera is not available') {
        Alert.alert(
          'Camera Not Available',
          'Your device does not have a camera or it is not available.'
        );
      } else {
        Alert.alert('Error', 'Failed to take photo: ' + error.message);
      }
    }
  };

  const handleAddPhotos = async () => {
    if (selectedPhotos.length === 0) {
      Alert.alert('No Selection', 'Please select at least one photo.');
      return;
    }

    try {
      await addPhotos(selectedPhotos, currentProjectId);
      Alert.alert('Success', `${selectedPhotos.length} photo(s) added successfully!`);
      setSelectedPhotos([]);
    } catch (error) {
      Alert.alert('Error', 'Failed to add photos: ' + error.message);
    }
  };

  const removePhoto = (index) => {
    const updated = selectedPhotos.filter((_, i) => i !== index);
    setSelectedPhotos(updated);
  };

  const clearAll = () => {
    Alert.alert('Clear All', 'Remove all selected photos?', [
      { text: 'Cancel' },
      {
        text: 'Clear',
        onPress: () => setSelectedPhotos([]),
        style: 'destructive',
      },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Adding photos...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView style={styles.content}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Select Photos</Text>

          <View style={styles.buttonGroup}>
            <TouchableOpacity
              style={[styles.button, styles.primaryButton]}
              onPress={pickImages}
            >
              <MaterialCommunityIcons name="folder-open" size={32} color="white" />
              <Text style={styles.buttonText}>Browse Gallery</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.button, styles.secondaryButton]}
              onPress={takePhoto}
            >
              <MaterialCommunityIcons name="camera" size={32} color="white" />
              <Text style={styles.buttonText}>Take Photo</Text>
            </TouchableOpacity>
          </View>
        </View>

        {selectedPhotos.length > 0 && (
          <View style={styles.section}>
            <View style={styles.previewHeader}>
              <Text style={styles.sectionTitle}>
                Preview ({selectedPhotos.length})
              </Text>
              <TouchableOpacity onPress={clearAll}>
                <MaterialCommunityIcons name="delete-multiple" size={24} color="#FF6B6B" />
              </TouchableOpacity>
            </View>

            <View style={styles.previewGrid}>
              {selectedPhotos.map((uri, index) => (
                <View key={index} style={styles.previewItem}>
                  <Image source={{ uri }} style={styles.previewImage} />
                  <TouchableOpacity
                    style={styles.removeButton}
                    onPress={() => removePhoto(index)}
                  >
                    <MaterialCommunityIcons name="close-circle" size={24} color="white" />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          </View>
        )}

        <View style={styles.infoSection}>
          <MaterialCommunityIcons name="information" size={24} color="#007AFF" />
          <Text style={styles.infoText}>
            Photos are stored locally on your device. They are never uploaded to any server.
          </Text>
        </View>
      </ScrollView>

      {selectedPhotos.length > 0 && (
        <View style={styles.footer}>
          <TouchableOpacity
            style={styles.addButton}
            onPress={handleAddPhotos}
            disabled={loading}
          >
            <MaterialCommunityIcons name="plus" size={28} color="white" />
            <Text style={styles.addButtonText}>
              Add {selectedPhotos.length} Photo{selectedPhotos.length !== 1 ? 's' : ''}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  section: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
  },
  buttonGroup: {
    gap: 12,
  },
  button: {
    paddingVertical: 20,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButton: {
    backgroundColor: '#007AFF',
  },
  secondaryButton: {
    backgroundColor: '#34C759',
  },
  buttonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
    marginTop: 8,
  },
  previewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  previewGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  previewItem: {
    width: '32%',
    aspectRatio: 1,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#f0f0f0',
  },
  previewImage: {
    flex: 1,
    width: '100%',
  },
  removeButton: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    borderRadius: 12,
  },
  infoSection: {
    flexDirection: 'row',
    backgroundColor: '#E3F2FD',
    borderRadius: 12,
    padding: 12,
    gap: 12,
    alignItems: 'flex-start',
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    color: '#1976D2',
    lineHeight: 20,
  },
  footer: {
    backgroundColor: 'white',
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  addButton: {
    backgroundColor: '#34C759',
    borderRadius: 12,
    paddingVertical: 16,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  addButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
  },
});

export default AddPhotosScreen;
