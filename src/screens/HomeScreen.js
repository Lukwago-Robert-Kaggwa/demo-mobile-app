import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  AppState
} from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDriver, getVehicle, getTrips, getCurrentLocation, getActiveTrip, saveTrip, setCurrentLocation, clearActiveTrip, saveLastReminderTime, getLastReminderTime } from '../utils/storage';
import uploadService from '../utils/uploadService';

export default function HomeScreen() {
  const navigation = useNavigation();
  const [driver, setDriver] = useState(null);
  const [vehicle, setVehicle] = useState(null);
  const [tripCount, setTripCount] = useState(0);
  const [currentLocation, setCurrentLocationState] = useState('A');
  const [activeTrip, setActiveTripState] = useState(null);
  const [uploadStatus, setUploadStatus] = useState('');

  // Keep intervals in ref so they persist
  const uploadIntervalRef = useRef(null);
  const reminderIntervalRef = useRef(null);
  const appStateRef = useRef(AppState.currentState);

  useFocusEffect(
    React.useCallback(() => {
      loadData();
      return () => {};
    }, [])
  );

  useEffect(() => {
    loadData();
    
    // Setup upload check that runs every minute
    setupUploadCheck();
    
    // Setup reminder check that runs every minute
    setupReminderCheck();
    
    // Listen for app state changes
    const subscription = AppState.addEventListener('change', handleAppStateChange);
    
    return () => {
      // Clean up intervals
      if (uploadIntervalRef.current) {
        clearInterval(uploadIntervalRef.current);
      }
      if (reminderIntervalRef.current) {
        clearInterval(reminderIntervalRef.current);
      }
      subscription.remove();
    };
  }, []);

  const setupUploadCheck = () => {
    // Clear any existing interval
    if (uploadIntervalRef.current) {
      clearInterval(uploadIntervalRef.current);
    }
    
    // Check every 60 seconds (60000 ms)
    uploadIntervalRef.current = setInterval(async () => {
      console.log('Auto-upload check running...');
      await checkAndUpload();
    }, 60000);
  };

  const setupReminderCheck = () => {
    // Clear any existing interval
    if (reminderIntervalRef.current) {
      clearInterval(reminderIntervalRef.current);
    }
    
    // Check reminders every 60 seconds
    reminderIntervalRef.current = setInterval(async () => {
      console.log('Reminder check running...');
      await checkForReminders();
    }, 60000);
  };

  const handleAppStateChange = (nextAppState) => {
    if (appStateRef.current.match(/inactive|background/) && nextAppState === 'active') {
      // App came to foreground - check immediately
      console.log('App came to foreground');
      checkAndUpload();
      checkForReminders(); // Also check reminders
    }
    appStateRef.current = nextAppState;
  };

  const loadData = async () => {
    try {
      const driverData = await getDriver();
      const vehicleId = await getVehicle();
      const trips = await getTrips();
      const location = await getCurrentLocation();
      const activeTripData = await getActiveTrip();
      
      setDriver(driverData);
      setVehicle(vehicleId);
      setTripCount(trips.length);
      setCurrentLocationState(location || 'A');
      setActiveTripState(activeTripData);
    } catch (error) {
      console.error('Error loading data:', error);
    }
  };

  const checkAndUpload = async () => {
    console.log('Checking internet and uploading...');
    setUploadStatus('Checking...');
    
    const success = await uploadService.uploadAllData();
    
    if (success) {
      setUploadStatus('Uploaded ✓');
      // Clear status after 3 seconds
      setTimeout(() => setUploadStatus(''), 3000);
      loadData(); // Reload to update trip count
    } else {
      setUploadStatus('No internet');
      // Clear status after 2 seconds
      setTimeout(() => setUploadStatus(''), 2000);
    }
  };

  const manualUpload = async () => {
    Alert.alert(
      'Upload Data',
      'Send all trip data to server now?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Upload', onPress: async () => {
          setUploadStatus('Uploading...');
          const success = await uploadService.uploadAllData();
          
          if (success) {
            Alert.alert('Success', 'All data uploaded to server');
            setUploadStatus('Uploaded ✓');
            loadData();
          } else {
            Alert.alert('Failed', 'Could not upload. Check internet connection.');
            setUploadStatus('Failed');
          }
          
          setTimeout(() => setUploadStatus(''), 3000);
        }}
      ]
    );
  };

  const getEstimatedMinutes = (durationString) => {
    if (!durationString) return 30;
    const match = durationString.match(/(\d+)\s*minutes?/);
    return match ? parseInt(match[1]) : 30;
  };

  const checkForReminders = async () => {
    try {
      const now = new Date();
      const activeTrip = await getActiveTrip();
      
      console.log('Checking reminders, active trip:', activeTrip ? 'Yes' : 'No');
      
      if (activeTrip) {
        // Check for arrival reminder
        await checkArrivalReminder(activeTrip, now);
      } else {
        // Check for new trip reminder (only when no active trip)
        await checkNewTripReminder(now);
      }
    } catch (error) {
      console.error('Error checking reminders:', error);
    }
  };

  const checkArrivalReminder = async (trip, now) => {
    const startTime = new Date(trip.startTime);
    const elapsedMinutes = (now - startTime) / (1000 * 60);
    const estimatedMinutes = getEstimatedMinutes(trip.estimatedDuration);
    
    console.log(`Arrival check: elapsed ${elapsedMinutes.toFixed(1)} min, estimated ${estimatedMinutes} min`);
    
    // Check if estimated time has passed
    if (elapsedMinutes >= estimatedMinutes) {
      // Check if we showed this reminder in the last 5 minutes
      const lastReminderKey = `last_arrival_reminder_${trip.id}`;
      const lastReminder = await AsyncStorage.getItem(lastReminderKey);
      const fiveMinutesAgo = new Date(now.getTime() - 5 * 60000);
      
      if (!lastReminder || new Date(lastReminder) < fiveMinutesAgo) {
        console.log('Showing arrival reminder');
        Alert.alert(
          'Arrival Reminder',
          `Have you arrived at Point ${trip.to}?\n\nTrip: Point ${trip.from} → Point ${trip.to}\nStarted: ${formatTime(trip.startTime)}\nEstimated: ${trip.estimatedDuration}`,
          [
            {
              text: 'Not Yet',
              style: 'cancel',
              onPress: () => {
                console.log('User said "Not Yet"');
                AsyncStorage.setItem(lastReminderKey, now.toISOString());
              }
            },
            {
              text: 'Yes, I Arrived',
              onPress: async () => {
                console.log('User confirmed arrival');
                await confirmArrival(trip);
              }
            }
          ]
        );
      } else {
        console.log('Already showed arrival reminder recently');
      }
    }
  };

  const checkNewTripReminder = async (now) => {
    // Check if we should show new trip reminder
    const lastTripCompletion = await AsyncStorage.getItem('last_trip_completion');
    
    console.log('New trip check, last completion:', lastTripCompletion);
    
    if (lastTripCompletion) {
      const completionTime = new Date(lastTripCompletion);
      const minutesSinceCompletion = (now - completionTime) / (1000 * 60);
      
      // Check if it's been 15 minutes or more since last trip completion
      if (minutesSinceCompletion >= 15) {
        // Check if we showed this reminder in the last 15 minutes
        const lastNewTripReminder = await getLastReminderTime();
        const fifteenMinutesAgo = new Date(now.getTime() - 15 * 60000);
        
        if (!lastNewTripReminder || new Date(lastNewTripReminder) < fifteenMinutesAgo) {
          console.log('Showing new trip reminder');
          Alert.alert(
            'New Trip Reminder',
            'Ready for your next trip?',
            [
              {
                text: 'Start New Trip',
                onPress: () => {
                  console.log('User wants to start new trip');
                  saveLastReminderTime(now.toISOString());
                  navigation.navigate('StartTrip');
                }
              },
              {
                text: 'Not Yet',
                style: 'cancel',
                onPress: () => {
                  console.log('User said "Not Yet" to new trip');
                  saveLastReminderTime(now.toISOString());
                }
              }
            ]
          );
        } else {
          console.log('Already showed new trip reminder recently');
        }
      } else {
        console.log(`Only ${minutesSinceCompletion.toFixed(1)} minutes since last trip, need 15`);
      }
    } else {
      console.log('No last trip completion recorded');
    }
  };

  const confirmArrival = async (trip) => {
    try {
      console.log('Confirming arrival for trip:', trip.id);
      
      const arrivalTime = new Date().toISOString();
      const updatedTrip = {
        ...trip,
        status: 'COMPLETED',
        endTime: arrivalTime,
        arrivalConfirmedAt: arrivalTime
      };
      
      // Save the completed trip
      await saveTrip(updatedTrip);
      
      // Update current location to destination
      await setCurrentLocation(trip.to);
      
      // Clear active trip
      await clearActiveTrip();
      
      // Record trip completion time for new trip reminders
      await AsyncStorage.setItem('last_trip_completion', arrivalTime);
      
      // Clear reminder flags
      await AsyncStorage.removeItem(`last_arrival_reminder_${trip.id}`);
      
      // Reload data
      await loadData();
      
      Alert.alert(
        'Arrival Confirmed!',
        `✅ You have successfully arrived at Point ${trip.to}\n\n🕐 Arrival time: ${formatTime(arrivalTime)}\n📍 Current location updated to Point ${trip.to}`,
        [
          {
            text: 'OK',
            onPress: () => {
              console.log('User acknowledged arrival confirmation');
              // Nothing else needed - trip is already completed
            }
          }
        ]
      );
    } catch (error) {
      console.error('Error confirming arrival:', error);
      Alert.alert(
        'Error',
        'Failed to confirm arrival. Please try again.',
        [
          {
            text: 'OK',
            style: 'cancel'
          }
        ]
      );
    }
  };

  const formatTime = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
  };

  const handleStartTrip = () => {
    navigation.navigate('StartTrip');
  };

  const handleViewLogs = () => {
    navigation.navigate('TripLog');
  };

  const handleLogout = async () => {
    await AsyncStorage.multiRemove([
      'driver', 
      'vehicle', 
      'currentLocation', 
      'activeTrip', 
      'lastReminder',
      'last_trip_completion'
    ]);
    navigation.navigate('Login');
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Mining Tracker</Text>
        {driver && (
          <Text style={styles.driverId}>Driver: {driver.id} | Vehicle: {vehicle}</Text>
        )}
      </View>
      
      {/* Upload Status */}
      <View style={styles.uploadStatusContainer}>
        <Text style={styles.uploadStatusText}>
          {uploadStatus || 'Auto-upload every minute'}
        </Text>
        <TouchableOpacity onPress={manualUpload} style={styles.uploadButtonSmall}>
          <Text style={styles.uploadButtonSmallText}>UPLOAD NOW</Text>
        </TouchableOpacity>
      </View>
      
      <View style={styles.statsCard}>
        <View style={styles.statItem}>
          <Text style={styles.statNumber}>{tripCount}</Text>
          <Text style={styles.statLabel}>Total Trips</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statNumber}>{currentLocation}</Text>
          <Text style={styles.statLabel}>Current Location</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={[styles.statNumber, activeTrip ? styles.activeTripText : styles.inactiveTripText]}>
            {activeTrip ? '🚛' : '✓'}
          </Text>
          <Text style={styles.statLabel}>{activeTrip ? 'Active Trip' : 'Ready'}</Text>
        </View>
      </View>
      
      {activeTrip && (
        <View style={styles.activeTripCard}>
          <Text style={styles.activeTripTitle}>Active Trip</Text>
          <Text style={styles.activeTripRoute}>
            Point {activeTrip.from} → Point {activeTrip.to}
          </Text>
          <Text style={styles.activeTripTime}>
            Started: {new Date(activeTrip.startTime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
          </Text>
          <Text style={styles.activeTripDuration}>
            Estimated: {activeTrip.estimatedDuration}
          </Text>
          <Text style={styles.reminderInfo}>
            ⏰ You'll be reminded to confirm arrival every 5 minutes after estimated time
          </Text>
          <TouchableOpacity 
            style={styles.arrivalButton}
            onPress={() => confirmArrival(activeTrip)}
          >
            <Text style={styles.arrivalButtonText}>CONFIRM ARRIVAL NOW</Text>
          </TouchableOpacity>
        </View>
      )}
      
      <View style={styles.actions}>
        <TouchableOpacity style={styles.primaryButton} onPress={handleStartTrip}>
          <Text style={styles.buttonText}>🚛 START NEW TRIP</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.secondaryButton} onPress={handleViewLogs}>
          <Text style={styles.secondaryButtonText}>📋 VIEW TRIP LOGS</Text>
        </TouchableOpacity>
      </View>
      
      <View style={styles.infoCard}>
        <Text style={styles.infoTitle}>How It Works:</Text>
        <Text style={styles.infoItem}>📍 Current Location: Point {currentLocation}</Text>
        <Text style={styles.infoItem}>1. Start a trip (current location auto-filled)</Text>
        <Text style={styles.infoItem}>2. Select destination</Text>
        <Text style={styles.infoItem}>3. Confirm arrival when prompted (every 5 min until confirmed)</Text>
        <Text style={styles.infoItem}>4. Get new trip reminders 15 min after arrival</Text>
        <Text style={styles.infoItem}>📡 Trips auto-upload when internet available</Text>
      </View>
      
      <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
        <Text style={styles.logoutButtonText}>LOGOUT</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  header: {
    padding: 25,
    alignItems: 'center',
  },
  title: {
    fontSize: 32,
    color: 'white',
    fontWeight: 'bold',
    marginBottom: 10,
  },
  driverId: {
    fontSize: 18,
    color: '#4CAF50',
    fontWeight: '600',
  },
  uploadStatusContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1E1E1E',
    marginHorizontal: 20,
    marginBottom: 20,
    padding: 15,
    borderRadius: 10,
  },
  uploadStatusText: {
    color: '#4CAF50',
    fontSize: 14,
  },
  uploadButtonSmall: {
    backgroundColor: '#2196F3',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 5,
  },
  uploadButtonSmallText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  statsCard: {
    backgroundColor: '#1E1E1E',
    marginHorizontal: 20,
    padding: 25,
    borderRadius: 15,
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 30,
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 32,
    color: '#4FC3F7',
    fontWeight: 'bold',
    marginBottom: 5,
  },
  activeTripText: {
    color: '#FF9800',
  },
  inactiveTripText: {
    color: '#4CAF50',
  },
  statLabel: {
    color: '#888',
    fontSize: 14,
  },
  activeTripCard: {
    backgroundColor: '#2D2D2D',
    marginHorizontal: 20,
    padding: 20,
    borderRadius: 15,
    marginBottom: 20,
    borderLeftWidth: 5,
    borderLeftColor: '#FF9800',
  },
  activeTripTitle: {
    color: '#FF9800',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  activeTripRoute: {
    color: 'white',
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 5,
  },
  activeTripTime: {
    color: '#ccc',
    fontSize: 14,
    marginBottom: 5,
  },
  activeTripDuration: {
    color: '#4CAF50',
    fontSize: 14,
    marginBottom: 10,
  },
  reminderInfo: {
    color: '#FF9800',
    fontSize: 14,
    fontStyle: 'italic',
    marginBottom: 15,
  },
  arrivalButton: {
    backgroundColor: '#4CAF50',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  arrivalButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: 'bold',
  },
  actions: {
    paddingHorizontal: 20,
    marginBottom: 30,
  },
  primaryButton: {
    backgroundColor: '#2196F3',
    padding: 20,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 15,
  },
  buttonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    padding: 20,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#2196F3',
  },
  secondaryButtonText: {
    color: '#2196F3',
    fontSize: 16,
    fontWeight: 'bold',
  },
  infoCard: {
    backgroundColor: '#1E1E1E',
    marginHorizontal: 20,
    padding: 20,
    borderRadius: 10,
    marginBottom: 30,
  },
  infoTitle: {
    color: '#4CAF50',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 15,
  },
  infoItem: {
    color: '#ccc',
    fontSize: 16,
    marginBottom: 10,
  },
  logoutButton: {
    backgroundColor: '#666',
    marginHorizontal: 20,
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 30,
  },
  logoutButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
});