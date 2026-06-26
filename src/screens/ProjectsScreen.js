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
  ScrollView,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import useProjectStore from '../storage/projectStore';
import useTemplateStore from '../storage/templateStore';

const ProjectsScreen = ({ navigation }) => {
  const {
    projects,
    loading,
    loadProjects,
    createProject,
    deleteProject,
    setCurrentProject,
  } = useProjectStore();

  const { templates, loadTemplates } = useTemplateStore();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [projectDescription, setProjectDescription] = useState('');
  const [selectedTemplates, setSelectedTemplates] = useState(new Set());

  useEffect(() => {
    loadProjects();
    loadTemplates();
  }, []);

  const handleCreateProject = async () => {
    if (!projectName.trim()) {
      Alert.alert('Error', 'Please enter a project name');
      return;
    }

    try {
      const projectId = await createProject(
        projectName,
        projectDescription,
        selectedTemplates.size > 0 ? Array.from(selectedTemplates) : null
      );
      setProjectName('');
      setProjectDescription('');
      setSelectedTemplates(new Set());
      setShowCreateModal(false);
      
      // Set as current project and navigate
      setCurrentProject(projectId);
      navigation.navigate('ProjectDetail', { projectId });
    } catch (error) {
      Alert.alert('Error', error.message);
    }
  };

  const handleDeleteProject = (projectId, name) => {
    Alert.alert(
      'Delete Project',
      `Are you sure you want to delete "${name}" and all its photos?`,
      [
        { text: 'Cancel' },
        {
          text: 'Delete',
          onPress: async () => {
            try {
              await deleteProject(projectId);
              Alert.alert('Success', 'Project deleted!');
            } catch (error) {
              Alert.alert('Error', error.message);
            }
          },
          style: 'destructive',
        },
      ]
    );
  };

  const handleProjectPress = (projectId) => {
    setCurrentProject(projectId);
    navigation.navigate('ProjectDetail', { projectId });
  };

  const renderProjectItem = ({ item }) => (
    <TouchableOpacity
      style={styles.projectCard}
      onPress={() => handleProjectPress(item.id)}
    >
      <View style={styles.projectHeader}>
        <MaterialCommunityIcons name="briefcase" size={32} color="#007AFF" />
        <TouchableOpacity
          onPress={() => handleDeleteProject(item.id, item.name)}
          style={styles.deleteIcon}
        >
          <MaterialCommunityIcons name="delete" size={20} color="#FF6B6B" />
        </TouchableOpacity>
      </View>
      <Text style={styles.projectName}>{item.name}</Text>
      {item.description && (
        <Text style={styles.projectDescription}>{item.description}</Text>
      )}
      <Text style={styles.photoCount}>
        {item.photo_count} photo{item.photo_count !== 1 ? 's' : ''}
      </Text>
    </TouchableOpacity>
  );

  if (loading && projects.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Projects</Text>
        <TouchableOpacity
          onPress={() => setShowCreateModal(true)}
          style={styles.addButton}
        >
          <MaterialCommunityIcons name="plus" size={28} color="white" />
        </TouchableOpacity>
      </View>

      {projects.length === 0 ? (
        <View style={styles.emptyContainer}>
          <MaterialCommunityIcons name="briefcase-off" size={64} color="#ccc" />
          <Text style={styles.emptyText}>No projects yet</Text>
          <Text style={styles.emptySubtext}>
            Create a project to start organizing your photos
          </Text>
          <TouchableOpacity
            onPress={() => setShowCreateModal(true)}
            style={styles.emptyButton}
          >
            <MaterialCommunityIcons name="plus" size={20} color="white" />
            <Text style={styles.emptyButtonText}>Create Project</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={projects}
          renderItem={renderProjectItem}
          keyExtractor={(item) => item.id.toString()}
          numColumns={2}
          contentContainerStyle={styles.projectsGrid}
        />
      )}

      <Modal visible={showCreateModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <ScrollView style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Create Project</Text>
              <TouchableOpacity onPress={() => setShowCreateModal(false)}>
                <MaterialCommunityIcons name="close" size={28} color="#333" />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.input}
              placeholder="Project name"
              value={projectName}
              onChangeText={setProjectName}
              placeholderTextColor="#999"
            />

            <TextInput
              style={[styles.input, styles.descriptionInput]}
              placeholder="Description (optional)"
              value={projectDescription}
              onChangeText={setProjectDescription}
              placeholderTextColor="#999"
              multiline
            />

            <Text style={styles.sectionLabel}>Templates (Optional)</Text>
            <Text style={styles.sectionDescription}>
              Select one or more templates to apply to this project
            </Text>

            {templates.length > 0 ? (
              <View style={styles.templateList}>
                {templates.map((template) => (
                  <TouchableOpacity
                    key={template.id}
                    style={[
                      styles.templateOption,
                      selectedTemplates.has(template.id) && styles.templateOptionSelected,
                    ]}
                    onPress={() => {
                      const newSelected = new Set(selectedTemplates);
                      if (newSelected.has(template.id)) {
                        newSelected.delete(template.id);
                      } else {
                        newSelected.add(template.id);
                      }
                      setSelectedTemplates(newSelected);
                    }}
                  >
                    <MaterialCommunityIcons
                      name={selectedTemplates.has(template.id) ? 'checkbox-marked' : 'checkbox-blank-outline'}
                      size={20}
                      color={selectedTemplates.has(template.id) ? '#007AFF' : '#999'}
                    />
                    <View style={styles.templateOptionInfo}>
                      <Text
                        style={[
                          styles.templateOptionText,
                          selectedTemplates.has(template.id) && styles.templateOptionTextSelected,
                        ]}
                      >
                        {template.name}
                      </Text>
                      {template.description && (
                        <Text style={styles.templateOptionDescription}>
                          {template.description}
                        </Text>
                      )}
                      {template.label_count > 0 && (
                        <Text style={styles.templateOptionMeta}>
                          {template.label_count} label{template.label_count !== 1 ? 's' : ''}
                        </Text>
                      )}
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            ) : (
              <View style={styles.noTemplatesBox}>
                <MaterialCommunityIcons name="tag-multiple-outline" size={24} color="#999" />
                <Text style={styles.noTemplatesText}>No templates available</Text>
              </View>
            )}

            <TouchableOpacity
              onPress={handleCreateProject}
              style={styles.createButton}
            >
              <Text style={styles.createButtonText}>Create Project</Text>
            </TouchableOpacity>

            <View style={styles.spacer} />
          </ScrollView>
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
  projectsGrid: {
    padding: 8,
  },
  projectCard: {
    flex: 1,
    backgroundColor: 'white',
    borderRadius: 12,
    margin: 8,
    padding: 12,
    justifyContent: 'space-between',
  },
  projectHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  deleteIcon: {
    padding: 4,
  },
  projectName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  projectDescription: {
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
    maxHeight: '90%',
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
    height: 60,
    textAlignVertical: 'top',
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
    marginTop: 8,
  },
  sectionDescription: {
    fontSize: 12,
    color: '#999',
    marginBottom: 12,
  },
  templateList: {
    marginBottom: 16,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  templateOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    gap: 12,
  },
  templateOptionSelected: {
    backgroundColor: '#f0f7ff',
  },
  templateOptionInfo: {
    flex: 1,
  },
  templateOptionText: {
    fontSize: 15,
    color: '#333',
    fontWeight: '500',
  },
  templateOptionTextSelected: {
    color: '#007AFF',
    fontWeight: '600',
  },
  templateOptionDescription: {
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
  noTemplatesBox: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 20,
    alignItems: 'center',
    marginBottom: 16,
  },
  noTemplatesText: {
    color: '#999',
    marginTop: 8,
    fontSize: 14,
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
  spacer: {
    height: 16,
  },
});

export default ProjectsScreen;
