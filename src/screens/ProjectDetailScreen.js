import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  FlatList,
  Image,
  Modal,
  ActivityIndicator,
  TextInput,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import useProjectStore from '../storage/projectStore';
import useTemplateStore from '../storage/templateStore';
import usePhotoStore from '../storage/photoStore';

const ProjectDetailScreen = ({ route, navigation }) => {
  const { projectId } = route.params;
  const {
    getProject,
    getProjectPhotos,
    getProjectTemplates,
    deleteProject,
    updateProject,
    addTemplateToProject,
    removeTemplateFromProject,
  } = useProjectStore();
  const { templates, loadTemplates } = useTemplateStore();
  const { deletePhoto } = usePhotoStore();

  const [project, setProject] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [projectTemplates, setProjectTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showAddTemplateModal, setShowAddTemplateModal] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');

  useEffect(() => {
    loadProjectData();
  }, [projectId]);

  const loadProjectData = async () => {
    try {
      setLoading(true);
      const projectData = await getProject(projectId);
      setProject(projectData);
      setEditName(projectData?.name || '');
      setEditDescription(projectData?.description || '');

      const photosData = await getProjectPhotos(projectId);
      setPhotos(photosData || []);

      const templatesData = await getProjectTemplates(projectId);
      setProjectTemplates(templatesData || []);

      await loadTemplates();
    } catch (error) {
      Alert.alert('Error', 'Failed to load project');
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateProject = async () => {
    if (!editName.trim()) {
      Alert.alert('Error', 'Project name is required');
      return;
    }

    try {
      await updateProject(projectId, editName, editDescription);
      setProject({ ...project, name: editName, description: editDescription });
      setShowEditModal(false);
      Alert.alert('Success', 'Project updated!');
    } catch (error) {
      Alert.alert('Error', error.message);
    }
  };

  const handleDeleteProject = () => {
    Alert.alert(
      'Delete Project',
      `Are you sure you want to delete "${project.name}" and all its photos?`,
      [
        { text: 'Cancel' },
        {
          text: 'Delete',
          onPress: async () => {
            try {
              await deleteProject(projectId);
              Alert.alert('Success', 'Project deleted!');
              navigation.goBack();
            } catch (error) {
              Alert.alert('Error', error.message);
            }
          },
          style: 'destructive',
        },
      ]
    );
  };

  const handleAddTemplate = async (templateId) => {
    try {
      await addTemplateToProject(projectId, templateId);
      await loadProjectData();
      setShowAddTemplateModal(false);
      Alert.alert('Success', 'Template added to project!');
    } catch (error) {
      Alert.alert('Error', error.message);
    }
  };

  const handleRemoveTemplate = async (templateId) => {
    try {
      await removeTemplateFromProject(projectId, templateId);
      await loadProjectData();
      Alert.alert('Success', 'Template removed!');
    } catch (error) {
      Alert.alert('Error', error.message);
    }
  };

  const handleDeletePhoto = (photoId, filename) => {
    Alert.alert(
      'Delete Photo',
      `Delete "${filename}"?`,
      [
        { text: 'Cancel' },
        {
          text: 'Delete',
          onPress: async () => {
            try {
              await deletePhoto(photoId);
              setPhotos(photos.filter(p => p.id !== photoId));
              Alert.alert('Success', 'Photo deleted!');
            } catch (error) {
              Alert.alert('Error', 'Failed to delete photo');
            }
          },
          style: 'destructive',
        },
      ]
    );
  };

  const handleTakePhoto = () => {
    navigation.navigate('Camera', { projectId });
  };

  const handleViewPhoto = (photoId) => {
    navigation.navigate('PhotoViewer', { photoId });
  };

  const renderTemplateItem = ({ item }) => (
    <View style={styles.templateCard}>
      <View style={styles.templateHeader}>
        <View style={styles.templateInfo}>
          <Text style={styles.templateName}>{item.name}</Text>
          {item.description && (
            <Text style={styles.templateDescription}>{item.description}</Text>
          )}
          <Text style={styles.labelCount}>
            {item.labels?.length || 0} label{item.labels?.length !== 1 ? 's' : ''}
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => handleRemoveTemplate(item.id)}
          style={styles.removeButton}
        >
          <MaterialCommunityIcons name="close" size={20} color="#FF6B6B" />
        </TouchableOpacity>
      </View>
      {item.labels && item.labels.length > 0 && (
        <View style={styles.labelsPreview}>
          {item.labels.slice(0, 4).map((label) => (
            <View
              key={label.name}
              style={[styles.labelBadge, { backgroundColor: label.color || '#007AFF' }]}
            >
              <Text style={styles.labelBadgeText}>{label.name}</Text>
            </View>
          ))}
          {item.labels.length > 4 && (
            <Text style={styles.moreLabels}>+{item.labels.length - 4}</Text>
          )}
        </View>
      )}
    </View>
  );

  const renderPhotoItem = ({ item }) => (
    <TouchableOpacity
      style={styles.photoItem}
      onPress={() => handleViewPhoto(item.id)}
      onLongPress={() => handleDeletePhoto(item.id, item.filename)}
    >
      {item.thumbnail ? (
        <Image source={{ uri: item.thumbnail }} style={styles.photoThumbnail} />
      ) : (
        <View style={[styles.photoThumbnail, styles.photoPlaceholder]}>
          <MaterialCommunityIcons name="image-off" size={32} color="#ccc" />
        </View>
      )}
      <Text style={styles.photoFilename} numberOfLines={1}>
        {item.filename}
      </Text>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollContent}>
        {/* Project Header */}
        <View style={styles.headerSection}>
          <View style={styles.headerTop}>
            <View style={styles.projectInfo}>
              <Text style={styles.projectName}>{project?.name}</Text>
              {project?.description && (
                <Text style={styles.projectDescription}>{project.description}</Text>
              )}
            </View>
            <TouchableOpacity
              onPress={() => setShowEditModal(true)}
              style={styles.editButton}
            >
              <MaterialCommunityIcons name="pencil" size={20} color="#007AFF" />
            </TouchableOpacity>
          </View>

          <View style={styles.projectStats}>
            <View style={styles.stat}>
              <MaterialCommunityIcons name="image-multiple" size={20} color="#007AFF" />
              <Text style={styles.statText}>{photos.length} photos</Text>
            </View>
            <View style={styles.stat}>
              <MaterialCommunityIcons name="tag-multiple" size={20} color="#FF9500" />
              <Text style={styles.statText}>{projectTemplates.length} template{projectTemplates.length !== 1 ? 's' : ''}</Text>
            </View>
          </View>

          <View style={styles.actionButtons}>
            <TouchableOpacity
              style={[styles.actionButton, styles.cameraButton]}
              onPress={handleTakePhoto}
            >
              <MaterialCommunityIcons name="camera" size={18} color="white" />
              <Text style={styles.actionButtonText}>Take Photo</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionButton, styles.deleteButton]}
              onPress={handleDeleteProject}
            >
              <MaterialCommunityIcons name="delete" size={18} color="white" />
              <Text style={styles.actionButtonText}>Delete</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Templates Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Applied Templates</Text>
            <TouchableOpacity
              onPress={() => setShowAddTemplateModal(true)}
              style={styles.addButton}
            >
              <MaterialCommunityIcons name="plus" size={20} color="#007AFF" />
            </TouchableOpacity>
          </View>

          {projectTemplates.length > 0 ? (
            <FlatList
              data={projectTemplates}
              renderItem={renderTemplateItem}
              keyExtractor={(item) => item.id.toString()}
              scrollEnabled={false}
            />
          ) : (
            <View style={styles.emptyState}>
              <MaterialCommunityIcons name="tag-multiple-outline" size={40} color="#ccc" />
              <Text style={styles.emptyStateText}>No templates applied</Text>
              <TouchableOpacity
                style={styles.emptyStateButton}
                onPress={() => setShowAddTemplateModal(true)}
              >
                <Text style={styles.emptyStateButtonText}>Add a Template</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Photos Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Photos ({photos.length})</Text>

          {photos.length > 0 ? (
            <FlatList
              data={photos}
              renderItem={renderPhotoItem}
              keyExtractor={(item) => item.id}
              numColumns={3}
              columnWrapperStyle={styles.photoGrid}
              scrollEnabled={false}
            />
          ) : (
            <View style={styles.emptyState}>
              <MaterialCommunityIcons name="image-off" size={40} color="#ccc" />
              <Text style={styles.emptyStateText}>No photos yet</Text>
              <TouchableOpacity
                style={styles.emptyStateButton}
                onPress={handleTakePhoto}
              >
                <Text style={styles.emptyStateButtonText}>Take Your First Photo</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        <View style={styles.spacer} />
      </ScrollView>

      {/* Edit Project Modal */}
      <Modal visible={showEditModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Project</Text>
              <TouchableOpacity onPress={() => setShowEditModal(false)}>
                <MaterialCommunityIcons name="close" size={28} color="#333" />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.modalBody}
              contentContainerStyle={{ flexGrow: 1 }}
              keyboardShouldPersistTaps="handled"
              horizontal={false}
            >
              <Text style={styles.inputLabel}>Project Name</Text>
              <View style={styles.input}>
                <TextInput
                  style={styles.textInput}
                  placeholder="Project name"
                  value={editName}
                  onChangeText={setEditName}
                  placeholderTextColor="#999"
                />
              </View>

              <Text style={styles.inputLabel}>Description</Text>
              <View style={styles.input}>
                <TextInput
                  style={[styles.textInput, styles.descriptionInput]}
                  placeholder="Description (optional)"
                  value={editDescription}
                  onChangeText={setEditDescription}
                  placeholderTextColor="#999"
                  multiline
                  numberOfLines={4}
                />
              </View>

              <TouchableOpacity
                style={styles.submitButton}
                onPress={handleUpdateProject}
              >
                <Text style={styles.submitButtonText}>Save Changes</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Add Template Modal */}
      <Modal visible={showAddTemplateModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Template</Text>
              <TouchableOpacity onPress={() => setShowAddTemplateModal(false)}>
                <MaterialCommunityIcons name="close" size={28} color="#333" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              {templates.length > 0 ? (
                templates.map((template) => {
                  const isApplied = projectTemplates.some((t) => t.id === template.id);
                  return (
                    <TouchableOpacity
                      key={template.id}
                      style={[
                        styles.templateOption,
                        isApplied && styles.templateOptionDisabled,
                      ]}
                      onPress={() => !isApplied && handleAddTemplate(template.id)}
                      disabled={isApplied}
                    >
                      <View style={styles.templateOptionContent}>
                        <Text style={styles.templateOptionName}>{template.name}</Text>
                        {template.description && (
                          <Text style={styles.templateOptionDesc}>
                            {template.description}
                          </Text>
                        )}
                        <Text style={styles.templateOptionMeta}>
                          {template.labels?.length || 0} label
                          {template.labels?.length !== 1 ? 's' : ''}
                        </Text>
                      </View>
                      {isApplied ? (
                        <MaterialCommunityIcons
                          name="check-circle"
                          size={24}
                          color="#34C759"
                        />
                      ) : (
                        <MaterialCommunityIcons
                          name="plus-circle-outline"
                          size={24}
                          color="#007AFF"
                        />
                      )}
                    </TouchableOpacity>
                  );
                })
              ) : (
                <View style={styles.emptyState}>
                  <MaterialCommunityIcons name="tag-multiple-outline" size={40} color="#ccc" />
                  <Text style={styles.emptyStateText}>No templates available</Text>
                </View>
              )}
            </ScrollView>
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    flex: 1,
  },
  headerSection: {
    backgroundColor: 'white',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  projectInfo: {
    flex: 1,
  },
  projectName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  projectDescription: {
    fontSize: 14,
    color: '#666',
  },
  editButton: {
    padding: 8,
    marginLeft: 8,
  },
  projectStats: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 12,
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
  },
  cameraButton: {
    backgroundColor: '#007AFF',
  },
  deleteButton: {
    backgroundColor: '#FF6B6B',
  },
  actionButtonText: {
    color: 'white',
    fontWeight: '600',
    fontSize: 13,
  },
  section: {
    paddingHorizontal: 16,
    marginTop: 16,
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  addButton: {
    padding: 8,
  },
  templateCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  templateHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  templateInfo: {
    flex: 1,
  },
  templateName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  templateDescription: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  labelCount: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
    marginTop: 4,
  },
  removeButton: {
    padding: 4,
  },
  labelsPreview: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  labelBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  labelBadgeText: {
    fontSize: 11,
    color: 'white',
    fontWeight: '500',
  },
  moreLabels: {
    fontSize: 11,
    color: '#666',
    fontWeight: '500',
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  photoGrid: {
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  photoItem: {
    width: '31%',
    marginBottom: 8,
  },
  photoThumbnail: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: '#e0e0e0',
    borderRadius: 8,
    overflow: 'hidden',
  },
  photoPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoFilename: {
    fontSize: 10,
    color: '#666',
    marginTop: 4,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 32,
    backgroundColor: 'white',
    borderRadius: 12,
  },
  emptyStateText: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
  },
  emptyStateButton: {
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#007AFF',
    borderRadius: 6,
  },
  emptyStateButtonText: {
    color: 'white',
    fontSize: 13,
    fontWeight: '600',
  },
  spacer: {
    height: 16,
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
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  modalBody: {
    padding: 16,
    minHeight: '100%',
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    marginBottom: 16,
    overflow: 'hidden',
  },
  textInput: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    color: '#333',
  },
  descriptionInput: {
    paddingTop: 12,
    paddingBottom: 12,
    textAlignVertical: 'top',
  },
  submitButton: {
    backgroundColor: '#007AFF',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  submitButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  templateOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    marginBottom: 8,
  },
  templateOptionDisabled: {
    opacity: 0.6,
  },
  templateOptionContent: {
    flex: 1,
  },
  templateOptionName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#333',
  },
  templateOptionDesc: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  templateOptionMeta: {
    fontSize: 11,
    color: '#666',
    marginTop: 4,
    fontWeight: '500',
  },
});

export default ProjectDetailScreen;
