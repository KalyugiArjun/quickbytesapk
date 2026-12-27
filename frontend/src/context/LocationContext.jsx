import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const LocationContext = createContext(null);

const loadStoredCoords = () => {
  try {
    const raw = localStorage.getItem('quickbite_coords');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const lat = Number(parsed?.lat);
    const lng = Number(parsed?.lng);
    if (
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180 &&
      !(lat === 0 && lng === 0)
    ) {
      return { lat, lng };
    }
    return null;
  } catch {
    return null;
  }
};

export const LocationProvider = ({ children }) => {
  const [currentLocation, setCurrentLocation] = useState(() => {
    return localStorage.getItem('quickbite_location') || 'Select your location';
  });
  const [coordinates, setCoordinates] = useState(loadStoredCoords);
  const [locationStatus, setLocationStatus] = useState(() =>
    loadStoredCoords() ? 'ready' : 'idle'
  );
  const [locationError, setLocationError] = useState('');
  const [radiusKm, setRadiusKm] = useState(15);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);

  const savedPresets = [
    { label: 'Gomti Nagar', address: '1090 Chauraha Food Lane, Gomti Nagar', city: 'Lucknow', pincode: '226010', lat: 26.8548, lng: 81.0017 },
    { label: 'Hazratganj', address: 'MG Marg, Hazratganj', city: 'Lucknow', pincode: '226001', lat: 26.8467, lng: 80.9462 },
    { label: 'Powai', address: 'Central Avenue, Powai', city: 'Mumbai', pincode: '400076', lat: 19.1176, lng: 72.9060 },
    { label: 'Andheri West', address: 'Main Market Road, Andheri West', city: 'Mumbai', pincode: '400053', lat: 19.1363, lng: 72.8277 }
  ];

  const updateLocation = useCallback((newLoc, newCoords = undefined) => {
    if (newLoc) {
      setCurrentLocation(newLoc);
      localStorage.setItem('quickbite_location', newLoc);
    }
    if (newCoords && Number.isFinite(Number(newCoords.lat)) && Number.isFinite(Number(newCoords.lng))) {
      const cleanCoords = { lat: Number(newCoords.lat), lng: Number(newCoords.lng) };
      setCoordinates(cleanCoords);
      localStorage.setItem('quickbite_coords', JSON.stringify(cleanCoords));
      setLocationStatus('ready');
      setLocationError('');
    } else if (newCoords === null) {
      setCoordinates(null);
      localStorage.removeItem('quickbite_coords');
    }
    setIsLocationModalOpen(false);
  }, []);

  const detectGpsLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationStatus('unavailable');
      setLocationError('Geolocation is not supported on this device. Please select your area manually.');
      return;
    }

    setLocationStatus('detecting');
    setLocationError('');

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const cleanCoords = { lat, lng };
        setCoordinates(cleanCoords);
        localStorage.setItem('quickbite_coords', JSON.stringify(cleanCoords));
        setLocationStatus('ready');
        setLocationError('');

        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&addressdetails=1`,
            { headers: { Accept: 'application/json' } }
          );
          if (res.ok) {
            const data = await res.json();
            const addr = data?.address || {};
            const area = addr.suburb || addr.neighbourhood || addr.road || addr.village || addr.town;
            const city = addr.city || addr.state_district || addr.town || addr.state || '';
            const postcode = addr.postcode ? ` - ${addr.postcode}` : '';
            const label = [area, city].filter(Boolean).join(', ') + postcode;
            if (label) {
              setCurrentLocation(label);
              localStorage.setItem('quickbite_location', label);
              return;
            }
          }
        } catch {
          // Reverse-geocoding failure should not block GPS coordinates
        }

        const fallbackLabel = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
        setCurrentLocation(fallbackLabel);
        localStorage.setItem('quickbite_location', fallbackLabel);
      },
      (err) => {
        if (err?.code === 1) {
          setLocationStatus('denied');
          setLocationError('Location permission denied. Tap to retry or pick your area manually.');
        } else {
          setLocationStatus('unavailable');
          setLocationError('Could not detect GPS signal. You can retry or select your area manually.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }, []);

  // One-shot automatic GPS detection on initial load if no coordinates are saved yet
  useEffect(() => {
    if (!coordinates && locationStatus === 'idle') {
      detectGpsLocation();
    }
  }, [coordinates, locationStatus, detectGpsLocation]);

  return (
    <LocationContext.Provider
      value={{
        currentLocation,
        coordinates,
        locationStatus,
        locationError,
        radiusKm,
        setRadiusKm,
        detectGpsLocation,
        updateLocation,
        isLocationModalOpen,
        setIsLocationModalOpen,
        savedPresets
      }}
    >
      {children}
    </LocationContext.Provider>
  );
};

export const useLocationContext = () => {
  const context = useContext(LocationContext);
  if (!context) {
    throw new Error('useLocationContext must be used within a LocationProvider');
  }
  return context;
};
