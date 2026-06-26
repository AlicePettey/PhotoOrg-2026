import React, { useEffect, useState, useCallback } from 'react';
import NoteEditor from './NoteEditor';
import {
  View,
  Text,
  StyleSheet,
  Image,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import usePhotoStore from '../storage/photoStore';
import useProjectStore from '../storage/projectStore';
import { formatDate } from '../utils/helpers';

/**
 * Component to list all notes for a photo
 * MUST be outside PhotoViewerScreen (and definitely not inside StyleSheet)
 */
function PhotoNotesList({ photo }) {
  const { getNotesForPhoto } = usePhotoStore();
  const [notes, setNotes] = useState([]);
  const [loadingNotes, setLoadingNotes] = useState(false);

  const loadNotes = useCallback(async () => {
    if (!photo?.project_id || !photo?.filename) {
      setNotes([]);
      return;
    }

    setLoadingNotes(true);
    try {
      const result = await getNotesForPhoto(photo.project_id, photo.filename);
      setNotes(result || []);
    } catch (e) {
      console.error('Error loading notes:', e);
      setNotes([]);
    } finally {
      setLoadingNotes(false);
    }
  }, [photo?.project_id, photo?.filename, getNotesForPhoto]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!mounted) return;
      await loadNotes();
    })();
    return () => {
      mounted = false;
    };
  }, [loadNotes]);

  if (loadingNotes) {
    return (
      <View style={styles.notesLoading}>
        <ActivityIndicator size="small" color="#007AFF" />
        <Text style={styles.notesLoadingText}>Loading notes…</Text>
      </View>
    );
  }

  if (!notes.length) return null;

  return (
    <View style={styles.notesList}>
      {notes.map((note, idx) => (
        <View key={`${note.timestamp || idx}-${idx}`} style={styles.noteCard}>
          <Text style={styles.noteTimestamp}>{note.timestamp}</Text>
          <Text style={styles.noteText}>{note.text}</Text>
        </View>
      ))}
    </View>
  );
}

const PhotoViewerScreen = ({ route, navigation }) => {
  const { photoId } = route.params;

  const { getPhoto } = usePhotoStore();
  const { getProjectLabels } = useProjectStore();

  const [photo, setPhoto] = useState(null);
  const [loading, setLoading] = useState(true);

  const [labels, setLabels] = useState([]);
  const [photoLabels, setPhotoLabels] = useState(new Set());

  useEffect(() => {
    loadPhotoData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photoId]);

  const loadPhotoData = async () => {
    try {
      setLoading(true);

      const photoData = await getPhoto(photoId);
      setPhoto(photoData || null);

      // Get labels from project templates
      if (photoData?.project_id) {
        const projectLabels = await getProjectLabels(photoData.project_id);
        setLabels(projectLabels || []);
      } else {
        setLabels([]);
      }

      // If you previously stored label ids/names, keep parsing safely
      if (photoData?.label_names) {
        const setFromNames = new Set(
          String(photoData.label_names)
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        );
        setPhotoLabels(setFromNames);
      } else {
        setPhotoLabels(new Set());
      }
    } catch (error) {
      console.error('PhotoViewer load error:', error);
      Alert.alert('Error', 'Failed to load photo');
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  const handleToggleLabel = async (labelName) => {
    try {
      const next = new Set(photoLabels);
      if (next.has(labelName)) next.delete(labelName);
      else next.add(labelName);

      setPhotoLabels(next);

      // TODO: persist to DB (your schema currently stores labels via photo_labels + labels table,
      // but your template labels are "template_labels". If you want photo tagging persisted,
      // we should add a "labels" master list per project OR store tags as strings per photo.)
    } catch (error) {
      console.error('Toggle label error:', error);
      Alert.alert('Error', 'Failed to update label');
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  if (!photo) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Photo not found</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 24 }}>
      {/* Top bar */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.topBarBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.topBarTitle} numberOfLines={1}>
          Photo Viewer
        </Text>
        <View style={{ width: 42 }} />
      </View>

      {/* Image */}
      <View style={styles.imageContainer}>
        {photo.uri ? (
          <Image source={{ uri: photo.uri }} style={styles.image} resizeMode="contain" />
        ) : (
          <View style={styles.imagePlaceholder}>
            <MaterialCommunityIcons name="image-off" size={64} color="#ccc" />
          </View>
        )}
      </View>

      {/* Details */}
      <View style={styles.detailsSection}>
        <View style={styles.detailRow}>
          <MaterialCommunityIcons name="file-document" size={20} color="#007AFF" />
          <View style={styles.detailContent}>
            <Text style={styles.detailLabel}>Filename</Text>
            <Text style={styles.detailValue}>{photo.filename}</Text>
          </View>
        </View>

        <View style={styles.detailRow}>
          <MaterialCommunityIcons name="calendar" size={20} color="#007AFF" />
          <View style={styles.detailContent}>
            <Text style={styles.detailLabel}>Added Date</Text>
            <Text style={styles.detailValue}>
              {formatDate(photo.addedAt || photo.createdAt)}
            </Text>
          </View>
        </View>
      </View>

      {/* Notes Section */}
      <View style={styles.noteSection}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Notes</Text>
          <MaterialCommunityIcons name="note-edit" size={20} color="#007AFF" />
        </View>

        <PhotoNotesList photo={photo} />
        <NoteEditor photo={photo} />
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  center: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
  },

  topBar: {
    backgroundColor: 'white',
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  topBarBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#f1f1f1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  topBarTitle: { flex: 1, fontSize: 16, fontWeight: '700', color: '#333' },

  imageContainer: {
    width: '100%',
    height: 380,
    backgroundColor: '#000',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  image: { flex: 1, width: '100%' },
  imagePlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#111',
  },

  detailsSection: {
    backgroundColor: 'white',
    paddingHorizontal: 16,
    paddingVertical: 16,
    marginHorizontal: 8,
    marginTop: 12,
    borderRadius: 12,
  },

  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 12,
  },
  detailContent: { flex: 1 },
  detailLabel: { fontSize: 12, color: '#999', fontWeight: '600' },
  detailValue: { fontSize: 15, color: '#333', marginTop: 2 },

  noteSection: {
    backgroundColor: 'white',
    paddingHorizontal: 16,
    paddingVertical: 16,
    marginHorizontal: 8,
    marginTop: 12,
    borderRadius: 12,
  },

  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 18, fontWeight: 'bold', color: '#333' },

  labelsList: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  labelChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 6,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  labelChipActive: { backgroundColor: '#E3F2FD', borderColor: '#007AFF' },
  labelColor: { width: 10, height: 10, borderRadius: 5 },
  labelText: { fontSize: 14, color: '#666' },
  labelTextActive: { color: '#007AFF', fontWeight: '600' },

  emptyLabels: { alignItems: 'center', paddingVertical: 12 },
  emptyText: { fontSize: 16, fontWeight: '600', color: '#999' },
  emptySubtext: { fontSize: 14, color: '#bbb', marginTop: 4, textAlign: 'center' },

  errorText: { fontSize: 18, color: '#FF6B6B', textAlign: 'center' },

  notesLoading: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  notesLoadingText: { color: '#666', fontSize: 13 },
  notesList: { marginBottom: 16, gap: 8 },
  noteCard: {
    backgroundColor: '#f9f9f9',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#efefef',
  },
  noteTimestamp: { fontSize: 12, color: '#666', marginBottom: 6, fontWeight: '600' },
  noteText: { fontSize: 15, color: '#333' },
});

export default PhotoViewerScreen;