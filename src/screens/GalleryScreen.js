import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Image,
  Alert,
  ActivityIndicator,
  TextInput,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import usePhotoStore from '../storage/photoStore';
import { formatDate } from '../utils/helpers';

const GalleryScreen = ({ navigation }) => {
  const { photos, loading, initPhotoStorage, loadPhotos, deletePhoto, searchPhotos } = usePhotoStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPhotos, setSelectedPhotos] = useState(new Set());
  const [isSelectMode, setIsSelectMode] = useState(false);

  useEffect(() => {
    initPhotoStorage();
  }, []);

  const handlePhotoPress = (photoId) => {
    if (isSelectMode) {
      const newSelected = new Set(selectedPhotos);
      if (newSelected.has(photoId)) {
        newSelected.delete(photoId);
      } else {
        newSelected.add(photoId);
      }
      setSelectedPhotos(newSelected);
    } else {
      navigation.navigate('PhotoViewer', { photoId });
    }
  };

  const handleSearch = (query) => {
    setSearchQuery(query);
    if (query.trim().length > 0) {
      searchPhotos(query);
    } else {
      loadPhotos();
    }
  };

  const handleDeleteSelected = () => {
    if (selectedPhotos.size === 0) {
      Alert.alert('No Selection', 'Please select photos to delete.');
      return;
    }

    Alert.alert(
      'Delete Photos',
      `Are you sure you want to delete ${selectedPhotos.size} photo(s)?`,
      [
        { text: 'Cancel', onPress: () => {} },
        {
          text: 'Delete',
          onPress: async () => {
            for (const photoId of selectedPhotos) {
              await deletePhoto(photoId);
            }
            setSelectedPhotos(new Set());
            setIsSelectMode(false);
          },
          style: 'destructive',
        },
      ]
    );
  };

  const renderPhotoItem = ({ item }) => {
    const isSelected = selectedPhotos.has(item.id);
    return (
      <TouchableOpacity
        style={[styles.photoItem, isSelected && styles.selectedPhoto]}
        onPress={() => handlePhotoPress(item.id)}
        onLongPress={() => {
          setIsSelectMode(true);
          setSelectedPhotos(new Set([item.id]));
        }}
      >
        {item.thumbnail ? (
          <Image
            source={{ uri: item.thumbnail }}
            style={styles.photoImage}
          />
        ) : (
          <View style={styles.photoPlaceholder}>
            <MaterialCommunityIcons name="image" size={40} color="#ccc" />
          </View>
        )}
        {isSelected && (
          <View style={styles.selectedOverlay}>
            <MaterialCommunityIcons name="check-circle" size={32} color="#007AFF" />
          </View>
        )}
      </TouchableOpacity>
    );
  };

  if (loading && photos.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Gallery</Text>
        <View style={styles.headerButtons}>
          {isSelectMode && (
            <TouchableOpacity
              onPress={() => {
                setIsSelectMode(false);
                setSelectedPhotos(new Set());
              }}
              style={styles.headerButton}
            >
              <MaterialCommunityIcons name="close" size={24} color="#007AFF" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <View style={styles.searchContainer}>
        <MaterialCommunityIcons name="magnify" size={20} color="#999" />
        <TextInput
          style={styles.searchInput}
          placeholder="Search photos..."
          value={searchQuery}
          onChangeText={handleSearch}
        />
      </View>

      {photos.length === 0 ? (
        <View style={styles.emptyContainer}>
          <MaterialCommunityIcons name="image-off" size={64} color="#ccc" />
          <Text style={styles.emptyText}>No photos yet</Text>
          <Text style={styles.emptySubtext}>Add photos from the "Add Photos" tab</Text>
        </View>
      ) : (
        <>
          <FlatList
            data={photos}
            renderItem={renderPhotoItem}
            keyExtractor={(item) => item.id}
            numColumns={3}
            contentContainerStyle={styles.photoGrid}
          />
          {isSelectMode && selectedPhotos.size > 0 && (
            <View style={styles.floatingActionBar}>
              <Text style={styles.selectedCount}>{selectedPhotos.size} selected</Text>
              <TouchableOpacity
                onPress={handleDeleteSelected}
                style={styles.deleteButton}
              >
                <MaterialCommunityIcons name="delete" size={24} color="white" />
                <Text style={styles.deleteButtonText}>Delete</Text>
              </TouchableOpacity>
            </View>
          )}
        </>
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
  },
  header: {
    backgroundColor: 'white',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#000',
  },
  headerButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  headerButton: {
    padding: 8,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    marginHorizontal: 8,
    marginVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  searchInput: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 8,
    fontSize: 16,
  },
  photoGrid: {
    padding: 4,
  },
  photoItem: {
    flex: 1,
    aspectRatio: 1,
    margin: 4,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#f0f0f0',
  },
  photoImage: {
    flex: 1,
    width: '100%',
  },
  photoPlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f0f0f0',
  },
  selectedPhoto: {
    borderWidth: 3,
    borderColor: '#007AFF',
  },
  selectedOverlay: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: 'white',
    borderRadius: 16,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#999',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#bbb',
    marginTop: 8,
  },
  floatingActionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    paddingHorizontal: 16,
    paddingVertical: 12,
    justifyContent: 'space-between',
  },
  selectedCount: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FF6B6B',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 8,
  },
  deleteButtonText: {
    color: 'white',
    fontWeight: '600',
  },
});

export default GalleryScreen;
