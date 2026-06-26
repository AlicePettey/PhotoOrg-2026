import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { initDatabase, runMigrations } from './src/storage/database';
import ProjectsScreen from './src/screens/ProjectsScreen';
import ProjectDetailScreen from './src/screens/ProjectDetailScreen';
import TemplatesScreen from './src/screens/TemplatesScreen';
import CameraModeScreen from './src/screens/CameraModeScreen';
import PhotoViewerScreen from './src/screens/PhotoViewerScreen';
import SettingsScreen from './src/screens/SettingsScreen';

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

function ProjectsStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen 
        name="ProjectsList" 
        component={ProjectsScreen}
        options={{ animationEnabled: true }}
      />
      <Stack.Screen 
        name="ProjectDetail" 
        component={ProjectDetailScreen}
        options={{ animationEnabled: true }}
      />
      <Stack.Screen 
        name="Camera" 
        component={CameraModeScreen}
        options={{ animationEnabled: true }}
      />
      <Stack.Screen 
        name="PhotoViewer" 
        component={PhotoViewerScreen}
        options={{ 
          title: 'Photo Details',
          headerShown: true,
        }}
      />
    </Stack.Navigator>
  );
}

function AppTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ color, size }) => {
          let iconName;
          switch (route.name) {
            case 'ProjectsTab':
              iconName = 'briefcase';
              break;
            case 'TemplatesTab':
              iconName = 'tag-multiple';
              break;
            case 'SettingsTab':
              iconName = 'cog';
              break;
            default:
              iconName = 'circle';
          }
          return <MaterialCommunityIcons name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: '#007AFF',
        tabBarInactiveTintColor: '#8E8E93',
        headerShown: true,
      })}
    >
      <Tab.Screen
        name="ProjectsTab"
        component={ProjectsStack}
        options={{ 
          title: 'Projects',
          headerShown: false 
        }}
      />
      <Tab.Screen
        name="TemplatesTab"
        component={TemplatesScreen}
        options={{ 
          title: 'Templates',
          headerShown: false 
        }}
      />
      <Tab.Screen
        name="SettingsTab"
        component={SettingsScreen}
        options={{ 
          title: 'Settings' 
        }}
      />
    </Tab.Navigator>
  );
}

export default function App() {
  useEffect(() => {
    const setupDatabase = async () => {
      await initDatabase();
      await runMigrations();
    };
    setupDatabase();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <NavigationContainer>
          <AppTabs />
        </NavigationContainer>
        <StatusBar style="auto" />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
