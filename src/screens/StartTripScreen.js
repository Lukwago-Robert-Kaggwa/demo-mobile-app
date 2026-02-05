import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { saveTrip, getDriver, getVehicle, getCurrentLocation, saveActiveTrip, getActiveTrip, setCurrentLocation, clearActiveTrip } from '../utils/storage';

const LOCATIONS = [
  { id: 'A', name: 'Loading Zone', color: '#4CAF50' },
  { id: 'B', name: 'Crusher Station', color: '#2196F3' },
  { id: 'C', name: 'Waste Dump', color: '#FF9800' },
];

export default function StartTripScreen() {
  const navigation = useNavigation();
  const [currentLocation, setCurrentLocationState] = useState('A');
  const [destination, setDestination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTripExists, setActiveTripExists] = useState(false);

  useEffect(() => {
    loadCurrentLocation();
    checkActiveTrip();
  }, []);

  const loadCurrentLocation = async () => {
    try {
      const location = await getCurrentLocation();
      setCurrentLocationState(location || 'A');
      setLoading(false);
    } catch (error) {
      console.error('Error loading current location:', error);
      setCurrentLocationState('A');
      setLoading(false);
    }
  };

  const checkActiveTrip = async () => {
    try {
      const activeTrip = await getActiveTrip();
      if (activeTrip) {
        setActiveTripExists(true);
        Alert.alert(
          'Active Trip Exists',
          `You already have an active trip from Point ${activeTrip.from} to Point ${activeTrip.to}. Please complete it before starting a new one.`,
          [
            {
              text: 'Go to Home',
              onPress: () => navigation.navigate('Home')
            }
          ]
        );
      }
    } catch (error) {
      console.error('Error checking active trip:', error);
    }
  };

  const handleLocationSelect = (locationId, isCurrent) => {
    if (isCurrent) {
      Alert.alert('Info', 'Current location is auto-filled based on your last completed trip');
      return;
    } else {
      setDestination(locationId);
    }
  };

  const getEstimatedMinutes = (durationString) => {
    if (!durationString) return 20;
    const match = durationString.match(/(\d+)\s*minutes?/);
    return match ? parseInt(match[1]) : 20;
  };

  const calculateDuration = (from, to) => {
    const durations = {
      'A->B': '10 minutes',
      'A->C': '10 minutes',
      'B->A': '10 minutes',
      'B->C': '10 minutes',
      'C->A': '10 minutes',
      'C->B': '10 minutes',
    };

    return durations[`${from}->${to}`] || '20 minutes';
  };

  const scheduleArrivalReminder = async (trip) => {
    const estimatedMinutes = getEstimatedMinutes(trip.estimatedDuration);
    const reminderTime = estimatedMinutes * 60000;

    // Schedule the first reminder
    setTimeout(async () => {
      // Check if trip is still active
      const currentActiveTrip = await getActiveTrip();
      if (!currentActiveTrip || currentActiveTrip.id !== trip.id) {
        return; // Trip is no longer active
      }

      Alert.alert(
        'Arrival Reminder',
        `Have you arrived at Point ${trip.to}?\n\nTrip: Point ${trip.from} → Point ${trip.to}\nEstimated: ${trip.estimatedDuration}`,
        [
          {
            text: 'Not Yet',
            style: 'cancel',
            onPress: () => {
              // Schedule another reminder in 5 minutes
              setTimeout(() => scheduleRecurringReminder(trip), 5 * 60000);
            }
          },
          {
            text: 'Yes, I Arrived',
            onPress: () => confirmArrival(trip)
          }
        ]
      );
    }, reminderTime);
  };

  const scheduleRecurringReminder = async (trip) => {
    // Check if trip is still active
    const currentActiveTrip = await getActiveTrip();
    if (!currentActiveTrip || currentActiveTrip.id !== trip.id) {
      return; // Trip is no longer active
    }

    Alert.alert(
      'Arrival Reminder',
      `Have you arrived at Point ${trip.to}?\n\nThis reminder will repeat every 5 minutes until you confirm arrival.`,
      [
        {
          text: 'Not Yet',
          style: 'cancel',
          onPress: () => {
            // Schedule another reminder in 5 minutes
            setTimeout(() => scheduleRecurringReminder(trip), 5 * 60000);
          }
        },
        {
          text: 'Yes, I Arrived',
          onPress: () => confirmArrival(trip)
        }
      ]
    );
  };

  const handleStartTrip = async () => {
    if (!currentLocation) {
      Alert.alert('Error', 'Please select current location');
      return;
    }

    if (!destination) {
      Alert.alert('Error', 'Please select destination');
      return;
    }

    if (currentLocation === destination) {
      Alert.alert('Error', 'Current location and destination cannot be the same');
      return;
    }

    if (activeTripExists) {
      Alert.alert('Error', 'You already have an active trip. Please complete it first.');
      return;
    }

    try {
      const driver = await getDriver();
      const vehicleID = await getVehicle();

      if (!driver || !vehicleID) {
        Alert.alert('Error', 'Driver or vehicle information missing. Please login again.');
        navigation.navigate('Login');
        return;
      }

      const trip = {
        id: Date.now().toString(),
        driverId: driver.id,
        vehicleId: vehicleID,
        from: currentLocation,
        to: destination,
        startTime: new Date().toISOString(),
        status: 'IN_PROGRESS',
        estimatedDuration: calculateDuration(currentLocation, destination)
      };

      // Save trip and set as active
      await saveTrip(trip);
      await saveActiveTrip(trip);

      // Clear last trip completion time (since we're starting a new trip)
      await AsyncStorage.removeItem('last_trip_completion');

      // Schedule arrival reminder
      scheduleArrivalReminder(trip);

      Alert.alert(
        'Trip Started Successfully!',
        `Trip from Point ${currentLocation} to Point ${destination} has started.\n\nEstimated duration: ${trip.estimatedDuration}\n\nYou will be reminded to confirm arrival every 5 minutes after the estimated time.`,
        [
          {
            text: 'OK',
            onPress: () => navigation.navigate('Home')
          }
        ]
      );

    } catch (error) {
      console.error('Error starting trip:', error);
      Alert.alert('Error', 'Failed to start trip. Please try again.');
    }
  };

  const confirmArrival = async (trip) => {
    try {
      const arrivalTime = new Date().toISOString();
      const updatedTrip = {
        ...trip,
        status: 'COMPLETED',
        endTime: arrivalTime,
        arrivalConfirmedAt: arrivalTime // Add specific arrival confirmation time
      };

      // Save the completed trip
      await saveTrip(updatedTrip);

      // Update current location to destination
      await setCurrentLocation(trip.to);

      // Clear active trip
      await clearActiveTrip();

      // Record trip completion time for new trip reminders
      await AsyncStorage.setItem('last_trip_completion', arrivalTime);

      Alert.alert(
        'Arrival Confirmed!',
        `You have successfully arrived at Point ${trip.to} at ${formatTime(arrivalTime)}. Your current location has been updated.\n\nYou will be reminded to start a new trip in 15 minutes if you haven't started one.`,
        [
          {
            text: 'OK',
            onPress: () => navigation.navigate('Home')
          }
        ]
      );
    } catch (error) {
      console.error('Error confirming arrival:', error);
      Alert.alert('Error', 'Failed to confirm arrival. Please try again.');
    }
  };

  // Add formatTime helper function
  const formatTime = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Loading...</Text>
      </View>
    );
  }

  if (activeTripExists) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Cannot Start New Trip</Text>
        <View style={styles.errorCard}>
          <Text style={styles.errorText}>
            You already have an active trip. Please complete it before starting a new one.
          </Text>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.navigate('Home')}
          >
            <Text style={styles.backButtonText}>GO TO HOME</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>Start New Trip</Text>

      {/* Current Location (Auto-filled) */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>1. Current Location (Auto-detected)</Text>
        <View style={styles.locationsGrid}>
          {LOCATIONS.map((location) => (
            <TouchableOpacity
              key={`current-${location.id}`}
              style={[
                styles.locationButton,
                { backgroundColor: location.color },
                currentLocation === location.id && styles.currentLocation,
                currentLocation === location.id && styles.selectedLocation
              ]}
              onPress={() => handleLocationSelect(location.id, true)}
            >
              <Text style={styles.locationText}>Point {location.id}</Text>
              <Text style={styles.locationName}>{location.name}</Text>
              {currentLocation === location.id && (
                <Text style={styles.currentBadge}>CURRENT</Text>
              )}
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Destination Selection */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>2. Select Destination</Text>
        <View style={styles.locationsGrid}>
          {LOCATIONS.map((location) => (
            <TouchableOpacity
              key={`dest-${location.id}`}
              style={[
                styles.locationButton,
                { backgroundColor: location.color },
                destination === location.id && styles.selectedLocation,
                currentLocation === location.id && styles.disabledLocation
              ]}
              onPress={() => handleLocationSelect(location.id, false)}
              disabled={currentLocation === location.id}
            >
              <Text style={styles.locationText}>Point {location.id}</Text>
              <Text style={styles.locationName}>{location.name}</Text>
              {currentLocation === location.id && (
                <Text style={styles.disabledText}>(Current Location)</Text>
              )}
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Trip Summary */}
      {currentLocation && destination && (
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>Trip Summary</Text>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Route:</Text>
            <Text style={styles.summaryValue}>
              Point {currentLocation} → Point {destination}
            </Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Estimated Time:</Text>
            <Text style={styles.summaryValue}>
              {calculateDuration(currentLocation, destination)}
            </Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Reminders:</Text>
            <Text style={styles.summaryValue}>
              Arrival reminders every 5 min after estimated time
            </Text>
          </View>
        </View>
      )}

      {/* Start Button */}
      <TouchableOpacity
        style={[
          styles.startButton,
          (!currentLocation || !destination) && styles.disabledButton
        ]}
        onPress={handleStartTrip}
        disabled={!currentLocation || !destination}
      >
        <Text style={styles.startButtonText}>
          🚛 START TRIP
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.backButton}
        onPress={() => navigation.goBack()}
      >
        <Text style={styles.backButtonText}>BACK</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
    padding: 20,
  },
  title: {
    fontSize: 28,
    color: 'white',
    fontWeight: 'bold',
    margin: 20,
    textAlign: 'center',
  },
  errorCard: {
    backgroundColor: '#1E1E1E',
    padding: 20,
    borderRadius: 10,
    margin: 20,
    alignItems: 'center',
  },
  errorText: {
    color: '#FF9800',
    fontSize: 18,
    textAlign: 'center',
    marginBottom: 20,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    color: 'white',
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 15,
  },
  locationsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  locationButton: {
    width: '48%',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 10,
    opacity: 1,
  },
  currentLocation: {
    borderWidth: 3,
    borderColor: '#4CAF50',
  },
  selectedLocation: {
    borderWidth: 3,
    borderColor: 'white',
    transform: [{ scale: 1.05 }],
  },
  disabledLocation: {
    opacity: 0.5,
  },
  locationText: {
    color: 'white',
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  locationName: {
    color: 'white',
    fontSize: 14,
    textAlign: 'center',
  },
  currentBadge: {
    color: '#4CAF50',
    fontSize: 12,
    fontWeight: 'bold',
    marginTop: 5,
  },
  disabledText: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 12,
    marginTop: 5,
  },
  summaryCard: {
    backgroundColor: '#1E1E1E',
    padding: 15,
    borderRadius: 10,
    marginBottom: 20,
  },
  summaryTitle: {
    color: '#4CAF50',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 15,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  summaryLabel: {
    color: '#888',
    fontSize: 16,
  },
  summaryValue: {
    color: 'white',
    fontSize: 16,
    fontWeight: '500',
    textAlign: 'right',
    flex: 1,
    marginLeft: 10,
  },
  startButton: {
    backgroundColor: '#2196F3',
    padding: 20,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 15,
  },
  disabledButton: {
    backgroundColor: '#666',
  },
  startButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  backButton: {
    backgroundColor: 'transparent',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#666',
  },
  backButtonText: {
    color: '#888',
    fontSize: 16,
    fontWeight: 'bold',
  },
});