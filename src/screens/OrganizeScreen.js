import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  TextInput,
  Modal,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import useCollectionStore from '../storage/collectionStore';

const OrganizeScreen = ({ navigation }) => {
  const {
    collections,
    loading,
    loadCollections,
    createCollection,
    deleteCollection,
    getCollectionPhotos,
  } = useCollectionStore();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [collectionName, setCollectionName] = useState('');
  const [collectionDescription, setCollectionDescription] = useState('');

  useEffect(() => {
    loadCollections();
  }, []);

  const handleCreateCollection = async () => {
    if (!collectionName.trim()) {
      Alert.alert('Error', 'Please enter a collection name');
      return;
    }

    try {
      await createCollection(collectionName, collectionDescription);
      setCollectionName('');
      setCollectionDescription('');
      setShowCreateModal(false);
      Alert.alert('Success', 'Collection created!');
    } catch (error) {
      Alert.alert('Error', error.message);
    }
  };

  const handleDeleteCollection = (collectionId, collectionName) => {
    Alert.alert(
      'Delete Collection',
      `Are you sure you want to delete "${collectionName}"?`,
      [
        { text: 'Cancel' },
        {
          text: 'Delete',
          onPress: async () => {
            try {
              await deleteCollection(collectionId);
              Alert.alert('Success', 'Collection deleted!');
            } catch (error) {
              Alert.alert('Error', error.message);
            }
          },
          style: 'destructive',
        },
      ]
    );
  };

  const handleCollectionPress = async (collectionId, collectionName) => {
    // Collection detail view not yet implemented
    // For now, just show an alert
    try {
      const photos = await getCollectionPhotos(collectionId);
      Alert.alert(collectionName, `Contains ${photos?.length || 0} photos`);
    } catch (error) {
      Alert.alert('Error', 'Failed to load collection');
    }
  };

  const renderCollectionItem = ({ item }) => (
    <TouchableOpacity
      style={styles.collectionCard}
      onPress={() => handleCollectionPress(item.id, item.name)}
    >
      <View style={styles.collectionHeader}>
        <MaterialCommunityIcons name="folder" size={32} color="#007AFF" />
        <TouchableOpacity
          onPress={() => handleDeleteCollection(item.id, item.name)}
          style={styles.deleteIcon}
        >
          <MaterialCommunityIcons name="delete" size={20} color="#FF6B6B" />
        </TouchableOpacity>
      </View>
      <Text style={styles.collectionName}>{item.name}</Text>
      {item.description && (
        <Text style={styles.collectionDescription}>{item.description}</Text>
      )}
      <Text style={styles.photoCount}>
        {item.photo_count} photo{item.photo_count !== 1 ? 's' : ''}
      </Text>
    </TouchableOpacity>
  );

  if (loading && collections.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Collections</Text>
        <TouchableOpacity
          onPress={() => setShowCreateModal(true)}
          style={styles.addButton}
        >
          <MaterialCommunityIcons name="plus" size={28} color="white" />
        </TouchableOpacity>
      </View>

      {collections.length === 0 ? (
        <View style={styles.emptyContainer}>
          <MaterialCommunityIcons name="folder-off" size={64} color="#ccc" />
          <Text style={styles.emptyText}>No collections yet</Text>
          <Text style={styles.emptySubtext}>
            Create a collection to organize your photos
          </Text>
          <TouchableOpacity
            onPress={() => setShowCreateModal(true)}
            style={styles.emptyButton}
          >
            <MaterialCommunityIcons name="plus" size={20} color="white" />
            <Text style={styles.emptyButtonText}>Create Collection</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={collections}
          renderItem={renderCollectionItem}
          keyExtractor={(item) => item.id.toString()}
          numColumns={2}
          contentContainerStyle={styles.collectionsGrid}
        />
      )}

      <Modal visible={showCreateModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Create Collection</Text>
              <TouchableOpacity onPress={() => setShowCreateModal(false)}>
                <MaterialCommunityIcons name="close" size={28} color="#333" />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.input}
              placeholder="Collection name"
              value={collectionName}
              onChangeText={setCollectionName}
              placeholderTextColor="#999"
            />

            <TextInput
              style={[styles.input, styles.descriptionInput]}
              placeholder="Description (optional)"
              value={collectionDescription}
              onChangeText={setCollectionDescription}
              placeholderTextColor="#999"
              multiline
            />

            <TouchableOpacity
              onPress={handleCreateCollection}
              style={styles.createButton}
            >
              <Text style={styles.createButtonText}>Create</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
    paddingBottom: 12,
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
  addButton: {
    backgroundColor: '#007AFF',
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  collectionsGrid: {
    padding: 8,
  },
  collectionCard: {
    flex: 1,
    backgroundColor: 'white',
    borderRadius: 12,
    margin: 8,
    padding: 12,
    justifyContent: 'space-between',
  },
  collectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  deleteIcon: {
    padding: 4,
  },
  collectionName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  collectionDescription: {
    fontSize: 12,
    color: '#999',
    marginBottom: 8,
  },
  photoCount: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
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
    marginBottom: 24,
  },
  emptyButton: {
    backgroundColor: '#007AFF',
    flexDirection: 'row',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  emptyButtonText: {
    color: 'white',
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: 'white',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  input: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    marginBottom: 12,
    color: '#333',
  },
  descriptionInput: {
    height: 80,
    textAlignVertical: 'top',
  },
  createButton: {
    backgroundColor: '#007AFF',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  createButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
  },
});

export default OrganizeScreen;
