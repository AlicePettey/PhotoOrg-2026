import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const LabelsScreen = ({ navigation }) => {
  return (
    <View style={styles.container}>
      <View style={styles.infoCard}>
        <MaterialCommunityIcons name="information" size={64} color="#007AFF" />
        <Text style={styles.title}>Labels are in Templates</Text>
        <Text style={styles.description}>
          Labels are now managed inside Tag Templates. Create or edit templates to manage your labels.
        </Text>
        <TouchableOpacity
          style={styles.button}
          onPress={() => navigation.navigate('TemplatesTab')}
        >
          <MaterialCommunityIcons name="palette" size={20} color="white" />
          <Text style={styles.buttonText}>Go to Templates</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    paddingHorizontal: 20,
  },
  infoCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 16,
    marginBottom: 8,
  },
  description: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  button: {
    flexDirection: 'row',
    backgroundColor: '#007AFF',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    gap: 8,
  },
  buttonText: {
    color: 'white',
    fontWeight: '600',
    fontSize: 16,
  },
});

export default LabelsScreen;
