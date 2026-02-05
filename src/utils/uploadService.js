import AsyncStorage from '@react-native-async-storage/async-storage';
import { getTrips } from './storage';

class UploadService {
  constructor() {
    this.isOnline = false;
    this.uploadQueue = [];
  }

  // Simple network check
  async checkNetwork() {
    try {
      // Simple fetch to check network
      const response = await fetch('https://www.google.com/favicon.ico', {
        method: 'HEAD',
        cache: 'no-cache',
        timeout: 5000
      });
      this.isOnline = true;
      return true;
    } catch (error) {
      this.isOnline = false;
      return false;
    }
  }

  // Upload all trips to server
  async uploadAllData() {
    try {
      // Check network first
      const isOnline = await this.checkNetwork();
      if (!isOnline) {
        console.log('No internet connection');
        return false;
      }

      console.log('Internet detected, uploading data...');
      
      // Get all data
      const trips = await getTrips();

      if (trips.length === 0) {
        console.log('No trips to upload');
        return true;
      }

      // Prepare data for upload
      const uploadData = {
        trips,
        timestamp: new Date().toISOString(),
        deviceId: await this.getDeviceId()
      };

      // Replace with your actual API endpoint
      const API_URL = 'https://postman-echo.com/post';
      
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(uploadData),
        timeout: 10000
      });

      if (response.ok) {
        console.log(response.body)
        console.log('Data uploaded successfully');
        
        // Clear uploaded trips from local storage
        await AsyncStorage.removeItem('trips');
        
        // Keep only unsynced trips (none in this case since we cleared all)
        return true;
      } else {
        console.log('Upload failed:', response.status);
        return false;
      }

    } catch (error) {
      console.error('Upload error:', error);
      return false;
    }
  }

  // Simple device ID for tracking
  async getDeviceId() {
    try {
      let deviceId = await AsyncStorage.getItem('device_id');
      if (!deviceId) {
        deviceId = 'device_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
        await AsyncStorage.setItem('device_id', deviceId);
      }
      return deviceId;
    } catch (error) {
      return 'unknown_device';
    }
  }

  // Check and upload periodically (to be called from app)
  async checkAndUpload() {
    console.log('Checking network and uploading...');
    return await this.uploadAllData();
  }
}

// Export singleton instance
export default new UploadService();