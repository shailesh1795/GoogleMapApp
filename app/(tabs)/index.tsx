import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  View,
  Dimensions, 
  Text,
  Alert,
  TextInput,
  FlatList,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
} from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE, LatLng } from 'react-native-maps';
import * as Location from 'expo-location';
import axios from 'axios';

const { width, height } = Dimensions.get('window');
const GOOGLE_API_KEY = 'AIzaSyBUalyZ8UCAqVK7sLWTHOB8WsE5pU6nPD8';

export default function App() {
  const [currentLocation, setCurrentLocation] = useState<LatLng | null>(null);
  const [destination, setDestination] = useState<LatLng | null>(null);
  const [routeCoords, setRouteCoords] = useState<LatLng[]>([]);
  const [distance, setDistance] = useState('');
  const [duration, setDuration] = useState('');
  const [searchText, setSearchText] = useState('');
  const [predictions, setPredictions] = useState<any[]>([]);
  
  const [showSearch, setShowSearch] = useState(false);

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission denied', 'Location permission is required.');
        return;
      }

      const location = await Location.getCurrentPositionAsync({});
      setCurrentLocation({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });
    })();
  }, []);

  const decodePolyline = (t: string) => {
    let points: LatLng[] = [];
    let index = 0, lat = 0, lng = 0;

    while (index < t.length) {
      let b, shift = 0, result = 0;
      do {
        b = t.charCodeAt(index++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      let dlat = (result & 1) ? ~(result >> 1) : (result >> 1);
      lat += dlat;

      shift = 0;
      result = 0;
      do {
        b = t.charCodeAt(index++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      let dlng = (result & 1) ? ~(result >> 1) : (result >> 1);
      lng += dlng;

      points.push({ latitude: lat / 1e5, longitude: lng / 1e5 });
    }
    return points;
  };

  const handleSearchChange = async (text: string) => {
    setSearchText(text);
    if (text.length < 3) {
      setPredictions([]);
      return;
    }

    try {
      const response = await axios.get(
        `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${text}&key=${GOOGLE_API_KEY}`
      );
      setPredictions(response.data.predictions || []);
    } catch (error) {
      console.log('Autocomplete error', error);
    }
  };

  const selectPlace = async (placeId: string) => {
    try {
      const response = await axios.get(
        `https://maps.googleapis.com/maps/api/place/details/json?place_id=${placeId}&key=${GOOGLE_API_KEY}`
      );
      const location = response.data.result.geometry.location;
      const coords = { latitude: location.lat, longitude: location.lng };
      setDestination(coords);
      setSearchText('');
      setPredictions([]);
      setShowSearch(false);
      getDirections(currentLocation!, coords);
    } catch (error) {
      console.log('Place details error', error);
    }
  };

  const getDirections = async (origin: LatLng, dest: LatLng) => {
    try {
      const response = await axios.get(
        `https://maps.googleapis.com/maps/api/directions/json?origin=${origin.latitude},${origin.longitude}&destination=${dest.latitude},${dest.longitude}&key=${GOOGLE_API_KEY}`
      );
      if (response.data.routes.length) {
        const route = response.data.routes[0];
        const polyline = route.overview_polyline.points;
        const decoded = decodePolyline(polyline);
        setRouteCoords(decoded);
        setDistance(route.legs[0].distance.text);
        setDuration(route.legs[0].duration.text);
      } else {
        Alert.alert('Route error', 'No routes found.');
      }
    } catch (error) {
      console.log('Directions error', error);
    }
  };

  const onMapPress = (e: any) => {
    const coords = e.nativeEvent.coordinate;
    setDestination(coords);
    getDirections(currentLocation!, coords);
  };

  return (
    <View style={styles.container}>
      {currentLocation && (
        <MapView
          style={styles.map}
          provider={PROVIDER_GOOGLE}
          initialRegion={{
            ...currentLocation,
            latitudeDelta: 0.05,
            longitudeDelta: 0.05,
          }}
          showsUserLocation
          onPress={onMapPress}
        >
          {destination && <Marker coordinate={destination} title="Destination" />}
          {routeCoords.length > 0 && (
            <Polyline coordinates={routeCoords} strokeWidth={4} strokeColor="blue" />
          )}
        </MapView>
      )}

      <TouchableOpacity
        style={styles.searchButton}
        onPress={() => setShowSearch(true)}
      >
        <Text style={styles.searchButtonText}>Search Destination</Text>
      </TouchableOpacity>

      {distance && duration && (
        <View style={styles.infoBox}>
          <Text>Distance: {distance}</Text>
          <Text>Duration: {duration}</Text>
        </View>
      )}

      <Modal visible={showSearch} animationType="slide">
        <View style={styles.modalContainer}>
          <TextInput
            style={styles.input}
            placeholder="Search destination..."
            value={searchText}
            onChangeText={handleSearchChange}
            autoFocus
          />
          {<ActivityIndicator />}
          <FlatList
            data={predictions}
            keyExtractor={(item) => item.place_id}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.suggestion}
                onPress={() => selectPlace(item.place_id)}
              >
                <Text>{item.description}</Text>
              </TouchableOpacity>
            )}
          />
          <TouchableOpacity onPress={() => setShowSearch(true)}>
            <Text style={styles.cancel}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </Modal>
    </View>
  );
}
                         
const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { width, height },
  searchButton: {
    position: 'absolute',
    top: 40,
    alignSelf: 'center',
    backgroundColor: '#fff',
    padding: 10,
    borderRadius: 8,
    elevation: 4,
  },
  searchButtonText: { fontSize: 16 },
  infoBox: {
    position: 'absolute',
    bottom: 30,
    alignSelf: 'center',
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 8,
    elevation: 4,
  },
  modalContainer: { flex: 1, padding: 20 },
  input: {
    padding: 10,
    backgroundColor: '#eee',
    borderRadius: 8,
    fontSize: 16,
    marginBottom: 10,
  },
  suggestion: {
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#ccc',
  },
  cancel: {
    marginTop: 20,
    textAlign: 'center',
    color: 'red',
  },
});  