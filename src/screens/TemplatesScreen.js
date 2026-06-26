import React, { useEffect, useState, useCallback } from 'react';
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
import useTemplateStore from '../storage/templateStore';

const predefinedColors = [
  '#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8',
  '#F7DC6F', '#BB8FCE', '#85C1E2', '#F8B195', '#B8E6F0',
  '#FFB347', '#87CEEB', '#98FB98', '#FFB6C1', '#DDA0DD',
];

const toIdString = (id) => (id === null || id === undefined ? '' : String(id));
const makeLocalLabelId = () => `lbl_${Date.now()}_${Math.random().toString(16).slice(2)}`;

const TemplatesScreen = ({ navigation }) => {
  // Duplicate modal state
  const [showDuplicateModal, setShowDuplicateModal] = useState(false);
  const [duplicateBaseName, setDuplicateBaseName] = useState('');
  const [duplicateTemplateId, setDuplicateTemplateId] = useState(null);
  const [duplicateInput, setDuplicateInput] = useState('');

  const [selectedTemplateForImport, setSelectedTemplateForImport] = useState(null);

  const {
    templates,
    loading,
    loadTemplates,
    createTemplate,
    deleteTemplate,
    duplicateTemplate,
  } = useTemplateStore();

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingTemplateId, setEditingTemplateId] = useState(null);

  const [templateName, setTemplateName] = useState('');
  const [templateDescription, setTemplateDescription] = useState('');
  const [templateLabels, setTemplateLabels] = useState([]);
  const [childTemplateIds, setChildTemplateIds] = useState([]);

  const [newLabelName, setNewLabelName] = useState('');
  const [newLabelColor, setNewLabelColor] = useState(predefinedColors[0]);
  const [showColorPicker, setShowColorPicker] = useState(false);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  const resetForm = () => {
    setTemplateName('');
    setTemplateDescription('');
    setTemplateLabels([]);
    setChildTemplateIds([]);
    setNewLabelName('');
    setNewLabelColor(predefinedColors[0]);
    setShowColorPicker(false);
    setEditingTemplateId(null);
    setSelectedTemplateForImport(null);
  };

  const normalizeLabels = useCallback((labels = []) => {
    // Ensure every label has an id for safe rendering/toggling
    return labels.map((l) => ({
      ...l,
      id: l?.id ? toIdString(l.id) : makeLocalLabelId(),
    }));
  }, []);

  const handleAddLabelToTemplate = () => {
    const name = newLabelName.trim();
    if (!name) {
      Alert.alert('Error', 'Please enter a label name');
      return;
    }

    // prevent duplicates by NAME (human-facing rule)
    const exists = templateLabels.some(
      (l) => (l?.name || '').trim().toLowerCase() === name.toLowerCase()
    );
    if (exists) {
      Alert.alert('Error', 'A label with that name already exists in this template');
      return;
    }

    const newLabel = { id: makeLocalLabelId(), name, color: newLabelColor };
    setTemplateLabels((prev) => [...prev, newLabel]);

    setNewLabelName('');
    setNewLabelColor(predefinedColors[0]);
    setShowColorPicker(false);
  };

  const handleRemoveLabelFromTemplate = (labelId) => {
    const id = toIdString(labelId);
    setTemplateLabels((prev) => prev.filter((l) => toIdString(l?.id) !== id));
  };

  const handleEditTemplate = (template) => {
    setEditingTemplateId(template.id);
    setTemplateName(template.name || '');
    setTemplateDescription(template.description || '');
    setTemplateLabels(normalizeLabels(template.labels ? [...template.labels] : []));
    setChildTemplateIds(template.childTemplateIds ? [...template.childTemplateIds] : []);
    setSelectedTemplateForImport(null);
    setShowCreateModal(true);
  };

  const handleDeleteTemplate = (templateId, name) => {
    Alert.alert(
      'Delete Template',
      `Delete "${name}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteTemplate(templateId);
              Alert.alert('Success', 'Template deleted!');
            } catch (error) {
              Alert.alert('Error', error?.message || 'Failed to delete template');
            }
          },
        },
      ]
    );
  };

  const handleCreateOrUpdateTemplate = async () => {
    const name = templateName.trim();
    if (!name) {
      Alert.alert('Error', 'Please enter a template name');
      return;
    }

    try {
      const templateStore = useTemplateStore.getState();

      // Ensure local labels all have ids
      const nextLabels = normalizeLabels(templateLabels);

      if (editingTemplateId) {
        // 1) Update name/description
        if (!templateStore.updateTemplate) {
          throw new Error('updateTemplate is not available in templateStore');
        }
        await templateStore.updateTemplate(editingTemplateId, name, templateDescription);

        // 2) Sync labels (remove deleted + add new)
        const existing = await templateStore.getTemplate(editingTemplateId);
        const currentLabels = normalizeLabels(existing?.labels || []);

        const currentIds = new Set(currentLabels.map((l) => toIdString(l.id)));
        const newIds = new Set(nextLabels.map((l) => toIdString(l.id)));

        // Remove labels not present anymore
        // Prefer remove by id if your store supports it; otherwise fall back to remove by name.
        if (templateStore.removeLabelFromTemplate) {
          for (const oldLabel of currentLabels) {
            const oldId = toIdString(oldLabel?.id);
            if (oldId && !newIds.has(oldId)) {
              try {
                // try id first
                await templateStore.removeLabelFromTemplate(editingTemplateId, oldId);
              } catch (e) {
                // fallback to name (legacy store)
                if (oldLabel?.name) {
                  await templateStore.removeLabelFromTemplate(editingTemplateId, oldLabel.name);
                }
              }
            }
          }
        }

        // Add labels newly introduced
        // Store typically creates its own ids on insert, so we add by name/color.
        if (templateStore.addLabelToTemplate) {
          for (const label of nextLabels) {
            const id = toIdString(label?.id);
            if (id && !currentIds.has(id)) {
              await templateStore.addLabelToTemplate(
                editingTemplateId,
                label.name,
                label.color
              );
            }
          }
        }

        // Sync child templates
        if (templateStore.addChildTemplate && templateStore.removeChildTemplate) {
          const existingChildren = existing?.childTemplateIds || [];
          const newChildren = childTemplateIds;

          for (const childId of existingChildren) {
            if (!newChildren.includes(childId)) {
              await templateStore.removeChildTemplate(editingTemplateId, childId);
            }
          }
          for (const childId of newChildren) {
            if (!existingChildren.includes(childId)) {
              await templateStore.addChildTemplate(editingTemplateId, childId);
            }
          }
        }

        Alert.alert('Success', 'Template updated!');
      } else {
        // CREATE: optionally import labels from another template, merging by NAME (human expectation)
        let finalLabels = [...nextLabels];

        if (selectedTemplateForImport) {
          const importTemplate = await templateStore.getTemplate(selectedTemplateForImport);
          const imported = normalizeLabels(importTemplate?.labels || []);

          const existingNames = new Set(finalLabels.map((l) => (l?.name || '').trim().toLowerCase()));

          imported.forEach((l) => {
            const nm = (l?.name || '').trim().toLowerCase();
            if (nm && !existingNames.has(nm)) {
              finalLabels.push(l);
              existingNames.add(nm);
            }
          });
        }

        await createTemplate(name, templateDescription, finalLabels, childTemplateIds);
        Alert.alert('Success', 'Template created!');
      }

      resetForm();
      setShowCreateModal(false);
      await loadTemplates();
    } catch (error) {
      Alert.alert('Error', error?.message || 'Something went wrong');
    }
  };

  const handleDuplicateTemplate = (templateId, name) => {
    setDuplicateTemplateId(templateId);
    setDuplicateBaseName(name);
    setDuplicateInput(`${name} (Copy)`);
    setShowDuplicateModal(true);
  };

  const handleDuplicateConfirm = async () => {
    const newName = duplicateInput.trim();
    if (!newName) {
      Alert.alert('Error', 'Please enter a template name');
      return;
    }
    try {
      await duplicateTemplate(duplicateTemplateId, newName);
      Alert.alert('Success', 'Template duplicated!');
      setShowDuplicateModal(false);
      setDuplicateInput('');
      setDuplicateBaseName('');
      setDuplicateTemplateId(null);
      await loadTemplates();
    } catch (error) {
      Alert.alert('Error', error?.message || 'Failed to duplicate template');
    }
  };

  const renderTemplateItem = ({ item }) => (
    <View style={styles.templateCard}>
      <View style={styles.templateHeader}>
        <View style={styles.templateInfo}>
          <Text style={styles.templateName}>{item.name}</Text>
          {item.description ? (
            <Text style={styles.templateDescription}>{item.description}</Text>
          ) : null}

          <Text style={styles.labelCount}>
            {item.labels?.length || 0} {item.labels?.length === 1 ? 'label' : 'labels'}
          </Text>

          {item.labels?.length ? (
            <View style={styles.labelPreview}>
              {normalizeLabels(item.labels).slice(0, 3).map((label) => (
                <View
                  key={toIdString(label.id) || label.name}
                  style={[
                    styles.labelBadge,
                    { backgroundColor: label.color || '#007AFF' },
                  ]}
                >
                  <Text style={styles.labelBadgeText}>{label.name}</Text>
                </View>
              ))}
              {item.labels.length > 3 ? (
                <Text style={styles.moreLabels}>+{item.labels.length - 3}</Text>
              ) : null}
            </View>
          ) : null}
        </View>

        <View style={styles.templateActions}>
          <TouchableOpacity onPress={() => handleEditTemplate(item)} style={styles.actionIcon}>
            <MaterialCommunityIcons name="pencil" size={20} color="#007AFF" />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => handleDuplicateTemplate(item.id, item.name)}
            style={styles.actionIcon}
          >
            <MaterialCommunityIcons name="content-duplicate" size={20} color="#007AFF" />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => handleDeleteTemplate(item.id, item.name)}
            style={styles.actionIcon}
          >
            <MaterialCommunityIcons name="delete" size={20} color="#FF6B6B" />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  if (loading && templates.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Tag Templates</Text>
        <TouchableOpacity
          onPress={() => {
            resetForm();
            setShowCreateModal(true);
          }}
          style={styles.addButton}
        >
          <MaterialCommunityIcons name="plus" size={28} color="white" />
        </TouchableOpacity>
      </View>

      {templates.length === 0 ? (
        <View style={styles.emptyContainer}>
          <MaterialCommunityIcons name="tag-multiple-outline" size={64} color="#ccc" />
          <Text style={styles.emptyText}>No templates yet</Text>
          <Text style={styles.emptySubtext}>
            Create templates to reuse tag sets across projects
          </Text>
          <TouchableOpacity
            onPress={() => {
              resetForm();
              setShowCreateModal(true);
            }}
            style={styles.emptyButton}
          >
            <MaterialCommunityIcons name="plus" size={20} color="white" />
            <Text style={styles.emptyButtonText}>Create Template</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={templates}
          renderItem={renderTemplateItem}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={styles.listContainer}
        />
      )}

      {/* Create/Edit Modal */}
      <Modal visible={showCreateModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <ScrollView style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingTemplateId ? 'Edit Template' : 'Create Template'}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setShowCreateModal(false);
                  resetForm();
                }}
              >
                <MaterialCommunityIcons name="close" size={28} color="#333" />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.input}
              placeholder="Template name"
              value={templateName}
              onChangeText={setTemplateName}
              placeholderTextColor="#999"
            />

            <TextInput
              style={[styles.input, styles.descriptionInput]}
              placeholder="Description (optional)"
              value={templateDescription}
              onChangeText={setTemplateDescription}
              placeholderTextColor="#999"
              multiline
            />

            {!editingTemplateId ? (
              <>
                <Text style={styles.sectionLabel}>Import labels from existing template (optional)</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                  {templates.map((tpl) => (
                    <TouchableOpacity
                      key={tpl.id}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        marginRight: 8,
                        borderRadius: 8,
                        backgroundColor:
                          selectedTemplateForImport === tpl.id ? '#007AFF' : '#eee',
                      }}
                      onPress={() => setSelectedTemplateForImport(tpl.id)}
                    >
                      <Text
                        style={{
                          color:
                            selectedTemplateForImport === tpl.id ? 'white' : '#333',
                        }}
                      >
                        {tpl.name}
                      </Text>
                    </TouchableOpacity>
                  ))}

                  <TouchableOpacity
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 8,
                      backgroundColor:
                        selectedTemplateForImport === null ? '#007AFF' : '#eee',
                    }}
                    onPress={() => setSelectedTemplateForImport(null)}
                  >
                    <Text
                      style={{
                        color: selectedTemplateForImport === null ? 'white' : '#333',
                      }}
                    >
                      None
                    </Text>
                  </TouchableOpacity>
                </ScrollView>
              </>
            ) : null}

            <Text style={styles.sectionLabel}>Labels</Text>

            <View style={styles.labelInputSection}>
              <TextInput
                style={[styles.input, styles.labelNameInput]}
                placeholder="Label name"
                value={newLabelName}
                onChangeText={setNewLabelName}
                placeholderTextColor="#999"
              />
              <TouchableOpacity
                onPress={() => setShowColorPicker((v) => !v)}
                style={[styles.colorButton, { backgroundColor: newLabelColor }]}
              >
                <MaterialCommunityIcons name="palette" size={20} color="white" />
              </TouchableOpacity>
            </View>

            {showColorPicker ? (
              <View style={styles.colorPickerGrid}>
                {predefinedColors.map((color) => (
                  <TouchableOpacity
                    key={color}
                    style={[styles.colorButton, { backgroundColor: color, margin: 4 }]}
                    onPress={() => {
                      setNewLabelColor(color);
                      setShowColorPicker(false);
                    }}
                  >
                    <MaterialCommunityIcons name="palette" size={20} color="white" />
                    {newLabelColor === color ? (
                      <MaterialCommunityIcons name="check" size={20} color="white" />
                    ) : null}
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}

            {/* Child Template Selection */}
            <Text style={styles.sectionLabel}>Nested Templates</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
              {templates
                .filter((tpl) => !editingTemplateId || tpl.id !== editingTemplateId)
                .map((tpl) => (
                  <TouchableOpacity
                    key={tpl.id}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 8,
                      backgroundColor: childTemplateIds.includes(tpl.id) ? '#007AFF' : '#eee',
                      marginRight: 8,
                      marginBottom: 8,
                    }}
                    onPress={() => {
                      if (childTemplateIds.includes(tpl.id)) {
                        setChildTemplateIds(childTemplateIds.filter((id) => id !== tpl.id));
                      } else {
                        setChildTemplateIds([...childTemplateIds, tpl.id]);
                      }
                    }}
                  >
                    <Text style={{ color: childTemplateIds.includes(tpl.id) ? 'white' : '#333' }}>
                      {tpl.name}
                    </Text>
                  </TouchableOpacity>
                ))}
            </View>

            <TouchableOpacity onPress={handleAddLabelToTemplate} style={styles.addLabelButton}>
              <MaterialCommunityIcons name="plus" size={20} color="white" />
              <Text style={styles.addLabelButtonText}>Add Label</Text>
            </TouchableOpacity>

            {templateLabels.length > 0 ? (
              <View style={styles.labelsPreview}>
                <Text style={styles.previewLabel}>Labels ({templateLabels.length})</Text>

                {templateLabels.map((label) => {
                  const labelId = toIdString(label?.id);
                  return (
                    <View key={labelId || label.name} style={styles.labelPreviewItem}>
                      <View
                        style={[
                          styles.labelPreviewColor,
                          { backgroundColor: label.color || '#007AFF' },
                        ]}
                      />
                      <Text style={styles.labelPreviewName}>{label.name}</Text>
                      <TouchableOpacity
                        onPress={() => handleRemoveLabelFromTemplate(labelId)}
                        style={styles.removeLabelButton}
                      >
                        <MaterialCommunityIcons name="close" size={18} color="#FF6B6B" />
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>
            ) : null}

            <TouchableOpacity onPress={handleCreateOrUpdateTemplate} style={styles.createButton}>
              <Text style={styles.createButtonText}>
                {editingTemplateId ? 'Save Template' : 'Create Template'}
              </Text>
            </TouchableOpacity>

            <View style={styles.spacer} />
          </ScrollView>
        </View>
      </Modal>

      {/* Duplicate Modal */}
      <Modal visible={showDuplicateModal} transparent animationType="fade">
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.4)',
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          <View style={{ backgroundColor: 'white', borderRadius: 12, padding: 24, width: '85%' }}>
            <Text style={{ fontSize: 18, fontWeight: 'bold', marginBottom: 12 }}>
              Duplicate Template
            </Text>
            <Text style={{ marginBottom: 8 }}>
              Enter name for duplicate of "{duplicateBaseName}"
            </Text>
            <TextInput
              style={{
                borderWidth: 1,
                borderColor: '#ccc',
                borderRadius: 8,
                padding: 10,
                marginBottom: 16,
              }}
              value={duplicateInput}
              onChangeText={setDuplicateInput}
              placeholder="Template name"
              autoFocus
            />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 12 }}>
              <TouchableOpacity
                onPress={() => {
                  setShowDuplicateModal(false);
                  setDuplicateInput('');
                  setDuplicateBaseName('');
                  setDuplicateTemplateId(null);
                }}
              >
                <Text style={{ color: '#666', fontSize: 16 }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleDuplicateConfirm}>
                <Text style={{ color: '#007AFF', fontWeight: 'bold', fontSize: 16 }}>
                  Duplicate
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },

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
  title: { fontSize: 28, fontWeight: 'bold', color: '#000' },
  addButton: {
    backgroundColor: '#007AFF',
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },

  listContainer: { padding: 8 },
  templateCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    marginHorizontal: 8,
    marginVertical: 4,
    padding: 12,
  },
  templateHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  templateInfo: { flex: 1 },
  templateName: { fontSize: 16, fontWeight: 'bold', color: '#333' },
  templateDescription: { fontSize: 13, color: '#999', marginTop: 4 },
  labelCount: { fontSize: 12, color: '#666', fontWeight: '500', marginTop: 4 },

  labelPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    flexWrap: 'wrap',
    gap: 6,
  },
  labelBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  labelBadgeText: { color: 'white', fontSize: 11, fontWeight: '600' },
  moreLabels: { marginLeft: 4, color: '#666', fontSize: 12, fontWeight: '600' },

  templateActions: { flexDirection: 'row', gap: 8 },
  actionIcon: { padding: 8 },

  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { fontSize: 18, fontWeight: 'bold', color: '#999', marginTop: 16 },
  emptySubtext: { fontSize: 14, color: '#bbb', marginTop: 8, marginBottom: 24 },
  emptyButton: {
    backgroundColor: '#007AFF',
    flexDirection: 'row',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
    alignItems: 'center',
  },
  emptyButtonText: { color: 'white', fontWeight: '600' },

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
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: '#333' },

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
  descriptionInput: { height: 60, textAlignVertical: 'top' },

  sectionLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
    marginTop: 8,
  },

  labelInputSection: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  labelNameInput: { flex: 1, marginBottom: 0 },

  colorButton: {
    width: 48,
    height: 48,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },

  colorPickerGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },

  addLabelButton: {
    backgroundColor: '#34C759',
    flexDirection: 'row',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 16,
  },
  addLabelButtonText: { color: 'white', fontWeight: '600' },

  labelsPreview: { backgroundColor: '#f9f9f9', borderRadius: 8, padding: 12, marginBottom: 16 },
  previewLabel: { fontSize: 12, fontWeight: '600', color: '#666', marginBottom: 8 },

  labelPreviewItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    gap: 8,
  },
  labelPreviewColor: { width: 12, height: 12, borderRadius: 6 },
  labelPreviewName: { flex: 1, fontSize: 14, color: '#333', fontWeight: '500' },
  removeLabelButton: { padding: 4 },

  createButton: { backgroundColor: '#007AFF', paddingVertical: 14, borderRadius: 8, alignItems: 'center' },
  createButtonText: { color: 'white', fontSize: 18, fontWeight: '600' },

  spacer: { height: 16 },
});

export default TemplatesScreen;