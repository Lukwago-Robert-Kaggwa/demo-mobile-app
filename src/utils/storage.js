import AsyncStorage from '@react-native-async-storage/async-storage';

// Existing functions...
export const saveDriver = async (driver) => {
  try {
    await AsyncStorage.setItem('driver', JSON.stringify(driver));
  } catch (error) {
    console.error('Error saving driver:', error);
  }
};

export const getDriver = async () => {
  try {
    const driver = await AsyncStorage.getItem('driver');
    return driver ? JSON.parse(driver) : null;
  } catch (error) {
    console.error('Error getting driver:', error);
    return null;
  }
};

export const saveVehicle = async (vehicleId) => {
  try {
    await AsyncStorage.setItem('vehicle', vehicleId);
  } catch (error) {
    console.error('Error saving vehicle:', error);
  }
};

export const getVehicle = async () => {
  try {
    return await AsyncStorage.getItem('vehicle');
  } catch (error) {
    console.error('Error getting vehicle:', error);
    return null;
  }
};

export const saveTrip = async (trip) => {
  try {
    const trips = await getTrips();
    const existingIndex = trips.findIndex(t => t.id === trip.id);
    
    // Mark as unsynced by default
    const tripToSave = {
      ...trip,
      synced: false, // Mark as not synced
      syncedAt: null
    };
    
    if (existingIndex >= 0) {
      trips[existingIndex] = tripToSave;
    } else {
      trips.push(tripToSave);
    }
    
    await AsyncStorage.setItem('trips', JSON.stringify(trips));
    
    // If trip is completed, update current location
    if (trip.status === 'COMPLETED') {
      await setCurrentLocation(trip.to);
    }
  } catch (error) {
    console.error('Error saving trip:', error);
  }
};

// Get unsynced trips only
export const getUnsyncedTrips = async () => {
  try {
    const trips = await getTrips();
    return trips.filter(trip => !trip.synced);
  } catch (error) {
    console.error('Error getting unsynced trips:', error);
    return [];
  }
};

// Clear only synced trips (modified)
export const clearSyncedTrips = async () => {
  try {
    const trips = await getTrips();
    const unsyncedTrips = trips.filter(trip => !trip.synced);
    await AsyncStorage.setItem('trips', JSON.stringify(unsyncedTrips));
    return unsyncedTrips.length;
  } catch (error) {
    console.error('Error clearing synced trips:', error);
  }
};

// Mark trips as synced
export const markTripsAsSynced = async (tripIds) => {
  try {
    const trips = await getTrips();
    const updatedTrips = trips.map(trip => {
      if (tripIds.includes(trip.id)) {
        return {
          ...trip,
          synced: true,
          syncedAt: new Date().toISOString()
        };
      }
      return trip;
    });
    
    await AsyncStorage.setItem('trips', JSON.stringify(updatedTrips));
    return true;
  } catch (error) {
    console.error('Error marking trips as synced:', error);
    return false;
  }
};

export const getTrips = async () => {
  try {
    const trips = await AsyncStorage.getItem('trips');
    return trips ? JSON.parse(trips) : [];
  } catch (error) {
    console.error('Error getting trips:', error);
    return [];
  }
};

export const clearTrips = async () => {
  try {
    await AsyncStorage.removeItem('trips');
  } catch (error) {
    console.error('Error clearing trips:', error);
  }
};

export const clearAllData = async () => {
  try {
    await AsyncStorage.multiRemove(['driver', 'vehicle', 'trips', 'currentLocation', 'activeTrip', 'lastReminder']);
  } catch (error) {
    console.error('Error clearing all data:', error);
  }
};

// New functions for location tracking
export const setCurrentLocation = async (location) => {
  try {
    await AsyncStorage.setItem('currentLocation', location);
  } catch (error) {
    console.error('Error setting current location:', error);
  }
};

export const getCurrentLocation = async () => {
  try {
    return await AsyncStorage.getItem('currentLocation');
  } catch (error) {
    console.error('Error getting current location:', error);
    return 'A'; // Default to Point A
  }
};

// Active trip management
export const saveActiveTrip = async (trip) => {
  try {
    await AsyncStorage.setItem('activeTrip', JSON.stringify(trip));
  } catch (error) {
    console.error('Error saving active trip:', error);
  }
};

export const getActiveTrip = async () => {
  try {
    const activeTrip = await AsyncStorage.getItem('activeTrip');
    return activeTrip ? JSON.parse(activeTrip) : null;
  } catch (error) {
    console.error('Error getting active trip:', error);
    return null;
  }
};

export const clearActiveTrip = async () => {
  try {
    await AsyncStorage.removeItem('activeTrip');
  } catch (error) {
    console.error('Error clearing active trip:', error);
  }
};

// Reminder tracking
export const saveLastReminderTime = async (time) => {
  try {
    await AsyncStorage.setItem('lastReminder', time);
  } catch (error) {
    console.error('Error saving last reminder time:', error);
  }
};

export const getLastReminderTime = async () => {
  try {
    return await AsyncStorage.getItem('lastReminder');
  } catch (error) {
    console.error('Error getting last reminder time:', error);
    return null;
  }
};