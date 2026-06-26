// src/screens/CameraModeScreen.js

import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { Audio } from 'expo-av';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Animated,
  ScrollView,
  Dimensions,
  Modal,
  TextInput,
  PanResponder,
  Image,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import ZoomDial from '../components/ZoomDial';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import useProjectStore from '../storage/projectStore';
import useCameraSettingsStore from '../storage/cameraSettingsStore';
import usePhotoStore from '../storage/photoStore';
import useTemplateStore from '../storage/templateStore';

const { width } = Dimensions.get('window');

const toIdString = (id) => (id === null || id === undefined ? '' : String(id));

/**
 * Recursively renders nested template labels.
 * NOTE: Must live OUTSIDE CameraModeScreen component.
 */
function NestedTemplateGroup({ child, selectedTags, toggleTag }) {
  if (!child) return null;

  return (
    <View style={styles.nestedGroup}>
      <Text style={styles.nestedTitle}>{`Nested: ${child.name || `Template ${child.id}`}`}</Text>

      {child.labels?.length > 0 ? (
        child.labels.map((label) => {
          const labelId = toIdString(label?.id);
          const isSelected = labelId && selectedTags.has(labelId);

          return (
            <TouchableOpacity
              key={`${child.id}-${labelId || label?.name || 'label'}`}
              style={[styles.templateTag, isSelected && styles.templateTagActive]}
              onPress={() => labelId && toggleTag(labelId)}
              disabled={!labelId}
            >
              <View
                style={[
                  styles.templateTagColor,
                  { backgroundColor: label.color || '#007AFF' },
                ]}
              />
              <Text
                style={[
                  styles.templateTagText,
                  isSelected && styles.templateTagTextActive,
                ]}
                numberOfLines={1}
              >
                {label.name}
              </Text>

              {isSelected && (
                <MaterialCommunityIcons
                  name="check"
                  size={16}
                  color="#007AFF"
                  style={styles.templateTagCheckmark}
                />
              )}
            </TouchableOpacity>
          );
        })
      ) : (
        <Text style={styles.noTagsText}>No tags in this nested template</Text>
      )}

      {child.childTemplates?.length > 0 && (
        <View style={{ marginTop: 8 }}>
          {child.childTemplates.map((grandChild) => (
            <NestedTemplateGroup
              key={grandChild.id}
              child={grandChild}
              selectedTags={selectedTags}
              toggleTag={toggleTag}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const CameraModeScreen = ({ route, navigation }) => {
  const { projectId } = route.params;

  const cameraRef = useRef(null);
  const zoomValue = useRef(new Animated.Value(0)).current;

  const [permission, requestPermission] = useCameraPermissions();

  const [zoom, setZoom] = useState(0);
  // selectedTags now stores LABEL IDS (as strings)
  const [selectedTags, setSelectedTags] = useState(new Set());
  const [showSettings, setShowSettings] = useState(false);
  const [showQuickTags, setShowQuickTags] = useState(true);

  const [capturedPhoto, setCapturedPhoto] = useState(null);
  const [showConfirmation, setShowConfirmation] = useState(false);

  const [showNoteInput, setShowNoteInput] = useState(false);
  const [noteText, setNoteText] = useState('');

  const [expandedTemplateIds, setExpandedTemplateIds] = useState(new Set());

  const [projectTemplates, setProjectTemplates] = useState([]);
  const [templateDetailsMap, setTemplateDetailsMap] = useState({});

  // stores
  const { getProjectTemplates } = useProjectStore();
  const cameraSettingsStore = useCameraSettingsStore();
  const { settings: cameraSettings, loadSettings, saveSettings } = cameraSettingsStore;
  const { addPhoto, saveNote } = usePhotoStore();

  // Click sound
  const clickSoundRef = useRef(null);

  useEffect(() => {
    let sound;
    const loadSound = async () => {
      try {
        sound = new Audio.Sound();
        await sound.loadAsync(require('../../assets/camera_click.mp3'));
        clickSoundRef.current = sound;
      } catch (e) {
        console.warn('Failed to load click sound', e);
      }
    };

    loadSound();

    return () => {
      try {
        if (sound) sound.unloadAsync();
      } catch (e) {}
    };
  }, []);

  // Toggle by LABEL ID
  const toggleTag = useCallback((labelId) => {
    const id = toIdString(labelId);
    if (!id) return;

    setSelectedTags((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const requestAndLoad = useCallback(async () => {
    try {
      await loadSettings();

      // Default zoom
      const dz = typeof cameraSettings?.defaultZoom === 'number' ? cameraSettings.defaultZoom : 1;
      // expo-camera zoom is 0..1
      const normalized = Math.max(0, Math.min(1, (dz - 1) * 0.25)); // gentle mapping
      setZoom(normalized);

      if (projectId) {
        const templates = await getProjectTemplates(projectId);
        const list = templates || [];
        setProjectTemplates(list);

        // expand first by default
        if (list.length > 0) {
          setExpandedTemplateIds(new Set([list[0].id]));
        }

        // Build nested tree details for each template using templateStore.getTemplate recursively
        const templateStore = useTemplateStore.getState();

        const buildNode = async (templateId, visited = new Set()) => {
          if (!templateId) return null;
          if (visited.has(templateId)) return null; // guard cycles

          const nextVisited = new Set(visited);
          nextVisited.add(templateId);

          const tpl = await templateStore.getTemplate(templateId);
          if (!tpl) return null;

          const childTemplates = [];
          const childIds = tpl.childTemplateIds || [];

          for (const childId of childIds) {
            const childNode = await buildNode(childId, nextVisited);
            if (childNode) childTemplates.push(childNode);
          }

          return {
            id: tpl.id,
            name: tpl.name,
            labels: tpl.labels || [],
            childTemplates,
          };
        };

        const map = {};
        for (const t of list) {
          map[t.id] = await buildNode(t.id);
        }
        setTemplateDetailsMap(map);
      }
    } catch (error) {
      console.error('Error loading camera config:', error);
    }
  }, [projectId, getProjectTemplates, loadSettings, cameraSettings?.defaultZoom]);

  useEffect(() => {
    requestAndLoad();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderMove: (evt, { dy }) => {
          if (cameraSettings?.zoomControl !== 'volume') {
            setZoom((prevZoom) => {
              let newZoom = prevZoom - dy * 0.005;
              newZoom = Math.max(0, Math.min(1, newZoom));
              return newZoom;
            });
          }
        },
      }),
    [cameraSettings?.zoomControl]
  );

  /**
   * Build a map of labelId -> labelName for filename readability.
   * Pulls from the nested templateDetailsMap that you already built.
   */
  const labelIdToName = useMemo(() => {
    const map = new Map();

    const walk = (node) => {
      if (!node) return;
      if (node.labels?.length) {
        node.labels.forEach((lbl) => {
          const id = toIdString(lbl?.id);
          if (id && !map.has(id)) map.set(id, lbl?.name || id);
        });
      }
      if (node.childTemplates?.length) {
        node.childTemplates.forEach(walk);
      }
    };

    Object.values(templateDetailsMap || {}).forEach(walk);
    return map;
  }, [templateDetailsMap]);

  const generateFilename = useCallback(() => {
    // Convert selected LABEL IDS -> human label names (fallback to id)
    const tagNames = Array.from(selectedTags)
      .map((id) => labelIdToName.get(id) || id)
      .filter((t) => t && String(t).trim())
      .sort((a, b) => String(a).localeCompare(String(b)));

    const tagString = tagNames.join(' - ');

    const templateNames = (projectTemplates || [])
      .map((t) => t?.name)
      .filter(Boolean)
      .join(' - ');

    const parts = [];
    if (templateNames) parts.push(templateNames);
    if (tagString) parts.push(tagString);

    const base = parts.length > 0 ? parts.join(' - ') : 'photo';
    return `${base}.jpg`;
  }, [selectedTags, projectTemplates, labelIdToName]);

  const handleTakePhoto = useCallback(async () => {
    try {
      if (!cameraRef.current) return;

      if (cameraSettings?.clickSoundEnabled && clickSoundRef.current) {
        try {
          await clickSoundRef.current.replayAsync();
        } catch (e) {}
      }

      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.8,
        skipProcessing: false,
      });

      setCapturedPhoto(photo);

      if (cameraSettings?.autoConfirm) {
        // Auto confirm saves immediately
        await handleConfirmPhoto(photo);
      } else {
        setShowConfirmation(true);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to take photo: ' + (error?.message || 'Unknown error'));
    }
  }, [cameraSettings?.clickSoundEnabled, cameraSettings?.autoConfirm]);

  const handleConfirmPhoto = useCallback(
    async (photoOverride = null) => {
      try {
        const photo = photoOverride || capturedPhoto;
        if (!photo) return;

        const filename = generateFilename();
        await addPhoto(photo.uri, projectId, filename);

        if (cameraSettings?.notesDefault) {
          setShowNoteInput(true);
          setShowConfirmation(false);
          // keep capturedPhoto so the note can reference filename
        } else {
          setCapturedPhoto(null);
          setShowConfirmation(false);
          setSelectedTags(new Set());

          Alert.alert('Photo Saved', 'Would you like to add a note?', [
            { text: 'No', onPress: () => {} },
            { text: 'Yes', onPress: () => setShowNoteInput(true) },
          ]);
        }
      } catch (error) {
        Alert.alert('Error', 'Failed to save photo: ' + (error?.message || 'Unknown error'));
      }
    },
    [capturedPhoto, generateFilename, addPhoto, projectId, cameraSettings?.notesDefault]
  );

  const handleSaveNote = useCallback(async () => {
    try {
      if (noteText.trim()) {
        await saveNote(projectId, '', generateFilename(), noteText);
      }

      setNoteText('');
      setShowNoteInput(false);
      setCapturedPhoto(null);
      setShowConfirmation(false);
      setSelectedTags(new Set());
    } catch (error) {
      Alert.alert('Error', 'Failed to save note: ' + (error?.message || 'Unknown error'));
    }
  }, [noteText, saveNote, projectId, generateFilename]);

  // Permission states
  if (!permission) {
    return (
      <View style={styles.permissionContainer}>
        <MaterialCommunityIcons name="camera-off" size={64} color="#ccc" />
        <Text style={styles.permissionText}>Checking camera permission…</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.permissionContainer}>
        <MaterialCommunityIcons name="camera-off" size={64} color="#ccc" />
        <Text style={styles.permissionText}>Camera permission required</Text>
        <TouchableOpacity style={styles.permissionButton} onPress={requestPermission}>
          <Text style={styles.permissionButtonText}>Grant Permission</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.permissionButton, { marginTop: 10 }]}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.permissionButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Camera */}
      <View style={styles.cameraContainer} {...panResponder.panHandlers}>
        <CameraView ref={cameraRef} style={styles.camera} zoom={zoom} facing="back" enableTorch={false} />

        {/* Zoom Dial */}
        <ZoomDial zoom={zoom} setZoom={setZoom} />
      </View>

      {/* Top Controls */}
      <View style={styles.topControls} pointerEvents="box-none">
        <TouchableOpacity style={styles.topButton} onPress={() => navigation.goBack()}>
          <MaterialCommunityIcons name="close" size={24} color="white" />
        </TouchableOpacity>

        <View style={styles.topCenterControls}>
          {selectedTags.size > 0 && (
            <View style={styles.tagCountBadge}>
              <Text style={styles.tagCountText}>{selectedTags.size}</Text>
            </View>
          )}
        </View>

        <View style={styles.topRightControls}>
          {projectTemplates.length > 0 && (
            <TouchableOpacity style={styles.topButton} onPress={() => setShowQuickTags((v) => !v)}>
              <MaterialCommunityIcons name={showQuickTags ? 'tag-minus' : 'tag-plus'} size={24} color="white" />
            </TouchableOpacity>
          )}

          <TouchableOpacity style={styles.topButton} onPress={() => setShowSettings(true)}>
            <MaterialCommunityIcons name="cog" size={24} color="white" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Quick Tag Selector */}
      {projectTemplates.length > 0 && showQuickTags && (
        <View style={styles.quickTags} pointerEvents="box-none">
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.quickTagsVerticalContent}
            pointerEvents="auto"
          >
            {projectTemplates.map((template) => {
              const details = templateDetailsMap[template.id];

              return (
                <View key={template.id} style={styles.templateSection}>
                  <TouchableOpacity
                    style={styles.templateHeader}
                    onPress={() => {
                      setExpandedTemplateIds((prev) => {
                        const next = new Set(prev);
                        if (next.has(template.id)) next.delete(template.id);
                        else next.add(template.id);
                        return next;
                      });
                    }}
                  >
                    <MaterialCommunityIcons
                      name={expandedTemplateIds.has(template.id) ? 'chevron-down' : 'chevron-right'}
                      size={20}
                      color="#007AFF"
                    />
                    <Text style={styles.templateHeaderText}>{template.name}</Text>
                    <Text style={styles.templateHeaderCount}>({details?.labels?.length || 0})</Text>
                  </TouchableOpacity>

                  {expandedTemplateIds.has(template.id) && (
                    <View style={styles.templateTagsContainer}>
                      {details?.labels?.length > 0 ? (
                        details.labels.map((label) => {
                          const labelId = toIdString(label?.id);
                          const isSelected = labelId && selectedTags.has(labelId);

                          return (
                            <TouchableOpacity
                              key={`${template.id}-${labelId || label?.name || 'label'}`}
                              style={[styles.templateTag, isSelected && styles.templateTagActive]}
                              onPress={() => labelId && toggleTag(labelId)}
                              disabled={!labelId}
                            >
                              <View
                                style={[
                                  styles.templateTagColor,
                                  { backgroundColor: label.color || '#007AFF' },
                                ]}
                              />
                              <Text
                                style={[
                                  styles.templateTagText,
                                  isSelected && styles.templateTagTextActive,
                                ]}
                                numberOfLines={1}
                              >
                                {label.name}
                              </Text>
                              {isSelected && (
                                <MaterialCommunityIcons
                                  name="check"
                                  size={16}
                                  color="#007AFF"
                                  style={styles.templateTagCheckmark}
                                />
                              )}
                            </TouchableOpacity>
                          );
                        })
                      ) : (
                        <Text style={styles.noTagsText}>No tags in this template</Text>
                      )}

                      {details?.childTemplates?.length > 0 && (
                        <View style={{ marginTop: 8 }}>
                          {details.childTemplates.map((child) => (
                            <NestedTemplateGroup
                              key={child.id}
                              child={child}
                              selectedTags={selectedTags}
                              toggleTag={toggleTag}
                            />
                          ))}
                        </View>
                      )}
                    </View>
                  )}
                </View>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Bottom Capture */}
      <View style={styles.bottomControl} pointerEvents="box-none">
        <TouchableOpacity style={styles.captureButton} onPress={handleTakePhoto}>
          <View style={styles.captureButtonInner} />
        </TouchableOpacity>
      </View>

      {/* Settings Modal */}
      <Modal visible={showSettings} transparent animationType="fade">
        <View style={styles.settingsOverlay}>
          <View style={styles.settingsPanel}>
            <TouchableOpacity style={styles.settingsClose} onPress={() => setShowSettings(false)}>
              <MaterialCommunityIcons name="close" size={28} color="#333" />
            </TouchableOpacity>

            <ScrollView style={styles.settingsContent}>
              <Text style={styles.settingTitle}>Camera Settings</Text>

              <View style={styles.settingItem}>
                <Text style={styles.settingLabel}>Zoom Control</Text>
                <View style={styles.settingOptions}>
                  {['volume', 'gesture', 'both'].map((option) => (
                    <TouchableOpacity
                      key={option}
                      style={[
                        styles.settingOption,
                        cameraSettings?.zoomControl === option && styles.settingOptionActive,
                      ]}
                      onPress={() => saveSettings({ zoomControl: option })}
                    >
                      <Text
                        style={[
                          styles.settingOptionText,
                          cameraSettings?.zoomControl === option && styles.settingOptionTextActive,
                        ]}
                      >
                        {option.charAt(0).toUpperCase() + option.slice(1)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.settingDivider} />

              <View style={styles.settingToggle}>
                <Text style={styles.settingLabel}>Quick Tags</Text>
                <TouchableOpacity
                  style={[styles.toggle, cameraSettings?.quickTagsEnabled && styles.toggleActive]}
                  onPress={() => saveSettings({ quickTagsEnabled: !cameraSettings?.quickTagsEnabled })}
                >
                  {cameraSettings?.quickTagsEnabled && <View style={styles.toggleInner} />}
                </TouchableOpacity>
              </View>

              <View style={styles.settingDivider} />

              <View style={styles.settingToggle}>
                <Text style={styles.settingLabel}>Auto Confirm</Text>
                <TouchableOpacity
                  style={[styles.toggle, cameraSettings?.autoConfirm && styles.toggleActive]}
                  onPress={() => saveSettings({ autoConfirm: !cameraSettings?.autoConfirm })}
                >
                  {cameraSettings?.autoConfirm && <View style={styles.toggleInner} />}
                </TouchableOpacity>
              </View>

              <View style={styles.settingDivider} />

              <View style={styles.settingToggle}>
                <Text style={styles.settingLabel}>Default Notes</Text>
                <TouchableOpacity
                  style={[styles.toggle, cameraSettings?.notesDefault && styles.toggleActive]}
                  onPress={() => saveSettings({ notesDefault: !cameraSettings?.notesDefault })}
                >
                  {cameraSettings?.notesDefault && <View style={styles.toggleInner} />}
                </TouchableOpacity>
              </View>

              <View style={styles.settingDivider} />

              <View style={styles.settingToggle}>
                <Text style={styles.settingLabel}>Click Sound</Text>
                <TouchableOpacity
                  style={[styles.toggle, cameraSettings?.clickSoundEnabled && styles.toggleActive]}
                  onPress={() => saveSettings({ clickSoundEnabled: !cameraSettings?.clickSoundEnabled })}
                >
                  {cameraSettings?.clickSoundEnabled && <View style={styles.toggleInner} />}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Photo Confirmation */}
      <Modal visible={showConfirmation} transparent animationType="fade">
        <View style={styles.confirmationModal}>
          <View style={styles.confirmationContentRow}>
            <View style={styles.previewContainerConstrained}>
              {capturedPhoto ? (
                <Image source={{ uri: capturedPhoto.uri }} style={styles.previewImageConstrained} resizeMode="contain" />
              ) : (
                <Text style={styles.previewText}>No preview</Text>
              )}
            </View>

            <View style={styles.confirmationButtonsColumn}>
              <TouchableOpacity style={styles.confirmButton} onPress={() => handleConfirmPhoto()}>
                <MaterialCommunityIcons name="check" size={24} color="white" />
                <Text style={styles.confirmButtonText}>Confirm</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.retakeButton}
                onPress={() => {
                  setShowConfirmation(false);
                  setCapturedPhoto(null);
                }}
              >
                <MaterialCommunityIcons name="refresh" size={24} color="white" />
                <Text style={styles.retakeButtonText}>Retake</Text>
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity
            onPress={() => {
              setShowConfirmation(false);
              setCapturedPhoto(null);
            }}
            style={styles.confirmationClose}
          >
            <MaterialCommunityIcons name="close" size={28} color="white" />
          </TouchableOpacity>
        </View>
      </Modal>

      {/* Note Input Modal */}
      <Modal visible={showNoteInput} transparent animationType="slide">
        <View style={styles.noteModal}>
          <View style={styles.noteContent}>
            <View style={styles.noteHeader}>
              <Text style={styles.noteTitle}>Add Note</Text>
              <TouchableOpacity onPress={() => setShowNoteInput(false)}>
                <MaterialCommunityIcons name="close" size={28} color="#333" />
              </TouchableOpacity>
            </View>

            <Text style={styles.noteLabel}>Filename: {generateFilename()}</Text>

            <TextInput
              style={styles.noteInput}
              placeholder="Enter your note..."
              placeholderTextColor="#999"
              value={noteText}
              onChangeText={setNoteText}
              multiline
              numberOfLines={6}
            />

            <View style={styles.noteButtons}>
              <TouchableOpacity style={styles.skipButton} onPress={handleSaveNote}>
                <Text style={styles.skipButtonText}>Skip Note</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.saveNoteButton} onPress={handleSaveNote}>
                <MaterialCommunityIcons name="check" size={24} color="white" />
                <Text style={styles.saveNoteButtonText}>Save Note</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  cameraContainer: { flex: 1, position: 'relative' },
  camera: { flex: 1 },

  permissionContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
    paddingHorizontal: 24,
  },
  permissionText: { color: '#fff', fontSize: 18, marginTop: 16, textAlign: 'center' },
  permissionButton: {
    marginTop: 20,
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: '#007AFF',
    borderRadius: 8,
  },
  permissionButtonText: { color: 'white', fontWeight: '600' },

  zoomIndicator: {
    position: 'absolute',
    bottom: 120,
    right: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  zoomText: { color: 'white', fontSize: 14, fontWeight: '600' },

  topControls: {
    position: 'absolute',
    top: 16,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  topButton: {
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  topCenterControls: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  topRightControls: { flexDirection: 'row', gap: 8, alignItems: 'center' },

  tagCountBadge: {
    backgroundColor: '#007AFF',
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tagCountText: { color: 'white', fontWeight: 'bold', fontSize: 14 },

  quickTags: {
    position: 'absolute',
    top: 70,
    left: 0,
    right: 0,
    maxHeight: 260,
  },
  quickTagsVerticalContent: { paddingHorizontal: 8, paddingVertical: 8 },

  templateSection: { marginBottom: 8 },
  templateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 122, 255, 0.15)',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    gap: 8,
  },
  templateHeaderText: { fontSize: 14, fontWeight: '600', color: '#007AFF', flex: 1 },
  templateHeaderCount: { fontSize: 12, color: '#666', fontWeight: '500' },

  templateTagsContainer: {
    paddingHorizontal: 12,
    paddingTop: 6,
    paddingBottom: 4,
    gap: 6,
  },

  templateTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  templateTagActive: { backgroundColor: 'rgba(0, 122, 255, 0.8)', borderColor: '#007AFF' },
  templateTagColor: { width: 8, height: 8, borderRadius: 4 },
  templateTagText: { color: '#fff', fontSize: 13, fontWeight: '500', flex: 1 },
  templateTagTextActive: { fontWeight: '600' },
  templateTagCheckmark: { marginLeft: 4 },
  noTagsText: {
    color: '#999',
    fontSize: 12,
    fontStyle: 'italic',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },

  nestedGroup: {
    marginBottom: 8,
    paddingLeft: 12,
    borderLeftWidth: 2,
    borderLeftColor: '#007AFF',
  },
  nestedTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#007AFF',
    marginBottom: 6,
    marginLeft: 4,
  },

  bottomControl: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 100,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
  },
  captureButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: 'rgba(255, 255, 255, 0.7)',
  },
  captureButtonInner: { width: 56, height: 56, borderRadius: 28, backgroundColor: 'white' },

  settingsOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'flex-end',
  },
  settingsPanel: {
    backgroundColor: 'white',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 16,
    maxHeight: '65%',
  },
  settingsClose: { position: 'absolute', top: 12, right: 12, zIndex: 10 },
  settingsContent: { paddingHorizontal: 16, paddingTop: 40, paddingBottom: 16 },

  settingTitle: { fontSize: 18, fontWeight: 'bold', color: '#333', marginBottom: 16 },
  settingItem: { marginBottom: 16 },
  settingLabel: { fontSize: 14, fontWeight: '600', color: '#333', marginBottom: 8 },
  settingOptions: { flexDirection: 'row', gap: 8 },
  settingOption: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    alignItems: 'center',
  },
  settingOptionActive: { backgroundColor: '#007AFF', borderColor: '#007AFF' },
  settingOptionText: { fontSize: 12, fontWeight: '500', color: '#333' },
  settingOptionTextActive: { color: 'white' },
  settingDivider: { height: 1, backgroundColor: '#e0e0e0', marginVertical: 12 },

  settingToggle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  toggle: {
    width: 48,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#e0e0e0',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  toggleActive: { backgroundColor: '#34C759' },
  toggleInner: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'white',
    alignSelf: 'flex-end',
  },

  confirmationModal: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  confirmationContentRow: {
    flexDirection: 'row',
    width: '90%',
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmationClose: { alignSelf: 'flex-end', marginTop: 10 },

  previewContainerConstrained: {
    width: Math.min(220, width * 0.45),
    height: Math.min(220, width * 0.45),
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: 16,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    overflow: 'hidden',
  },
  previewImageConstrained: { width: '95%', height: '95%', borderRadius: 10 },
  previewText: { color: '#999', fontSize: 16 },

  confirmationButtonsColumn: {
    flexDirection: 'column',
    gap: 16,
    marginLeft: 18,
    justifyContent: 'center',
    alignItems: 'stretch',
    width: '45%',
  },
  confirmButton: {
    flexDirection: 'row',
    backgroundColor: '#34C759',
    paddingVertical: 12,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  confirmButtonText: { color: 'white', fontWeight: '600' },

  retakeButton: {
    flexDirection: 'row',
    backgroundColor: '#FF6B6B',
    paddingVertical: 12,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  retakeButtonText: { color: 'white', fontWeight: '600' },

  noteModal: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  noteContent: {
    backgroundColor: 'white',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 32,
    maxHeight: '80%',
  },
  noteHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  noteTitle: { fontSize: 20, fontWeight: 'bold', color: '#333' },
  noteLabel: { fontSize: 12, color: '#666', marginBottom: 12, fontStyle: 'italic' },
  noteInput: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
    color: '#333',
    textAlignVertical: 'top',
    marginBottom: 16,
    minHeight: 120,
  },
  noteButtons: { flexDirection: 'row', gap: 12 },
  skipButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    alignItems: 'center',
  },
  skipButtonText: { fontWeight: '600', color: '#666' },
  saveNoteButton: {
    flex: 1,
    backgroundColor: '#007AFF',
    paddingVertical: 12,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  saveNoteButtonText: { color: 'white', fontWeight: '600' },
});

export default CameraModeScreen;