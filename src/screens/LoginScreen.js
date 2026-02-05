import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { saveDriver, saveVehicle } from '../utils/storage';

export default function LoginScreen() {
  const navigation = useNavigation();
  const [driverId, setDriverId] = useState('');
  const [vehicleId, setVehicleId] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!driverId.trim()) {
      alert('Please enter the driver ID');
      return;
    }

    if (!vehicleId.trim()) {
      alert('Please enter the vehicle ID');
      return;
    }

    setLoading(true);

    try {
      // Save driver info
      await saveDriver({
        id: driverId,
        name: `Driver ${driverId}`,
        loginTime: new Date().toISOString()
      });

      await saveVehicle(vehicleId);

      // Navigate to home
      navigation.navigate('Home');
    } catch (error) {
      alert('Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.content}>
        <Text style={styles.title}>🏭 Mining Tracker</Text>
        <Text style={styles.subtitle}>Simple Location Tracking</Text>

        <View style={styles.form}>
          <TextInput
            style={styles.input}
            placeholder="Enter Driver ID"
            placeholderTextColor="#888"
            value={driverId}
            onChangeText={setDriverId}
            autoCapitalize="none"
            autoCorrect={false}
          />

          <TextInput
            style={styles.input}
            placeholder="Enter Vehicle ID"
            placeholderTextColor="#888"
            value={vehicleId}
            onChangeText={setVehicleId}
            autoCapitalize="none"
            autoCorrect={false}
          />

          <TouchableOpacity
            style={styles.button}
            onPress={handleLogin}
            disabled={loading}
          >
            <Text style={styles.buttonText}>
              {loading ? 'LOGGING IN...' : 'LOGIN'}
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.footer}>
          For testing only. No password required.
        </Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  title: {
    fontSize: 36,
    color: '#4CAF50',
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 18,
    color: '#888',
    textAlign: 'center',
    marginBottom: 50,
  },
  form: {
    backgroundColor: '#1E1E1E',
    padding: 25,
    borderRadius: 15,
    marginBottom: 30,
  },
  input: {
    backgroundColor: '#2D2D2D',
    color: 'white',
    padding: 16,
    borderRadius: 10,
    fontSize: 16,
    marginBottom: 20,
  },
  button: {
    backgroundColor: '#2196F3',
    padding: 18,
    borderRadius: 10,
    alignItems: 'center',
  },
  buttonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  footer: {
    color: '#666',
    textAlign: 'center',
    fontSize: 14,
    marginTop: 20,
  },
});