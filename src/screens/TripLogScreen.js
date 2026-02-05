import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { getTrips, clearTrips } from '../utils/storage';

export default function TripLogScreen() {
  const navigation = useNavigation();
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadTrips();
  }, []);

  const loadTrips = async () => {
    setLoading(true);
    const tripList = await getTrips();
    // Sort trips by start time (newest first)
    tripList.sort((a, b) => new Date(b.startTime) - new Date(a.startTime));
    setTrips(tripList);
    setLoading(false);
  };

  const handleClearLogs = () => {
    clearTrips();
    loadTrips();
  };

  const formatDateTime = (dateString) => {
    if (!dateString) return 'Not arrived';
    const date = new Date(dateString);
    return date.toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatTime = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getStatusColor = (status) => {
    switch(status) {
      case 'IN_PROGRESS': return '#FF9800';
      case 'COMPLETED': return '#4CAF50';
      case 'CANCELLED': return '#F44336';
      default: return '#888';
    }
  };

  const calculateTripDuration = (trip) => {
    if (trip.status !== 'COMPLETED' || !trip.endTime || !trip.startTime) {
      return 'N/A';
    }
    
    const start = new Date(trip.startTime);
    const end = new Date(trip.endTime);
    const durationMs = end - start;
    const durationMinutes = Math.floor(durationMs / (1000 * 60));
    
    if (durationMinutes < 60) {
      return `${durationMinutes} minutes`;
    } else {
      const hours = Math.floor(durationMinutes / 60);
      const minutes = durationMinutes % 60;
      return `${hours}h ${minutes}m`;
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Trip History</Text>
        <Text style={styles.subtitle}>{trips.length} trips recorded</Text>
      </View>
      
      <ScrollView style={styles.scrollView}>
        {loading ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateText}>Loading trips...</Text>
          </View>
        ) : trips.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateText}>No trips recorded yet</Text>
            <Text style={styles.emptyStateSubtext}>Start your first trip from the Home screen</Text>
          </View>
        ) : (
          trips.map((trip, index) => (
            <View key={trip.id || index} style={styles.tripCard}>
              <View style={styles.tripHeader}>
                <View>
                  <Text style={styles.tripRoute}>
                    Point {trip.from} → Point {trip.to}
                  </Text>
                  <Text style={styles.tripDate}>
                    {formatDateTime(trip.startTime)}
                  </Text>
                </View>
                <View style={[styles.statusBadge, { backgroundColor: getStatusColor(trip.status) }]}>
                  <Text style={styles.statusText}>{trip.status || 'COMPLETED'}</Text>
                </View>
              </View>
              
              <View style={styles.tripDetails}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Started:</Text>
                  <Text style={styles.detailValue}>{formatTime(trip.startTime)}</Text>
                </View>
                
                {trip.status === 'COMPLETED' && trip.endTime && (
                  <>
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Arrived:</Text>
                      <Text style={[styles.detailValue, styles.arrivalTime]}>
                        {formatTime(trip.endTime)}
                      </Text>
                    </View>
                    
                    {trip.arrivalConfirmedAt && (
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Confirmed:</Text>
                        <Text style={[styles.detailValue, styles.confirmationTime]}>
                          {formatTime(trip.arrivalConfirmedAt)}
                        </Text>
                      </View>
                    )}
                    
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Duration:</Text>
                      <Text style={styles.detailValue}>
                        {calculateTripDuration(trip)}
                      </Text>
                    </View>
                  </>
                )}
                
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Estimated:</Text>
                  <Text style={styles.detailValue}>{trip.estimatedDuration || '30 minutes'}</Text>
                </View>
                
                {trip.driverId && (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Driver:</Text>
                    <Text style={styles.detailValue}>{trip.driverId} (Vehicle: {trip.vehicleId || 'N/A'})</Text>
                  </View>
                )}
              </View>
              
              {trip.notes && (
                <Text style={styles.notesText}>📝 {trip.notes}</Text>
              )}
              
              {/* Trip summary badge */}
              {trip.status === 'COMPLETED' && (
                <View style={styles.summaryBadge}>
                  <Text style={styles.summaryBadgeText}>
                    ✓ Arrival recorded at {formatTime(trip.endTime)}
                  </Text>
                </View>
              )}
            </View>
          ))
        )}
      </ScrollView>
      
      <View style={styles.footer}>
        {trips.length > 0 && (
          <TouchableOpacity style={styles.clearButton} onPress={handleClearLogs}>
            <Text style={styles.clearButtonText}>CLEAR ALL LOGS</Text>
          </TouchableOpacity>
        )}
        
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Text style={styles.backButtonText}>BACK TO HOME</Text>
        </TouchableOpacity>
      </View>
    </View>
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
    margin: 10,
  },
  title: {
    fontSize: 32,
    color: 'white',
    fontWeight: 'bold',
    marginBottom: 5,
  },
  subtitle: {
    fontSize: 16,
    color: '#888',
  },
  scrollView: {
    flex: 1,
    paddingHorizontal: 20,
  },
  emptyState: {
    backgroundColor: '#1E1E1E',
    padding: 40,
    borderRadius: 10,
    alignItems: 'center',
  },
  emptyStateText: {
    color: '#4CAF50',
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  emptyStateSubtext: {
    color: '#888',
    fontSize: 16,
    textAlign: 'center',
  },
  tripCard: {
    backgroundColor: '#1E1E1E',
    borderRadius: 10,
    padding: 20,
    marginBottom: 15,
  },
  tripHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 15,
  },
  tripRoute: {
    color: 'white',
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  tripDate: {
    color: '#888',
    fontSize: 14,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 5,
    marginLeft: 10,
  },
  statusText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  tripDetails: {
    borderTopWidth: 1,
    borderTopColor: '#333',
    paddingTop: 15,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  detailLabel: {
    color: '#888',
    fontSize: 14,
    width: 100,
  },
  detailValue: {
    color: '#ccc',
    fontSize: 14,
    flex: 1,
    textAlign: 'right',
  },
  arrivalTime: {
    color: '#4CAF50',
    fontWeight: 'bold',
  },
  confirmationTime: {
    color: '#2196F3',
    fontWeight: 'bold',
  },
  notesText: {
    color: '#FF9800',
    fontSize: 14,
    marginTop: 10,
    fontStyle: 'italic',
  },
  summaryBadge: {
    backgroundColor: '#2D2D2D',
    padding: 10,
    borderRadius: 5,
    marginTop: 15,
    alignItems: 'center',
  },
  summaryBadgeText: {
    color: '#4CAF50',
    fontSize: 12,
    fontWeight: '600',
  },
  footer: {
    padding: 20,
    margin: 10,
  },
  clearButton: {
    backgroundColor: '#F44336',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 15,
  },
  clearButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  backButton: {
    backgroundColor: '#2196F3',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  backButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
});