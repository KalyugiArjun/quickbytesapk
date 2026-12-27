import React, { useState, useEffect, useRef } from 'react';
import { MapPin, Navigation, Check, Loader2, Search, Plus } from 'lucide-react';
import Modal from './Modal';
import { useLocationContext } from '../../context/LocationContext';

const formatNominatimPlace = (item) => {
  const addr = item.address || {};
  const primary =
    addr.suburb ||
    addr.neighbourhood ||
    addr.road ||
    addr.village ||
    addr.town ||
    item.name ||
    item.display_name?.split(',')[0];
  const city = addr.city || addr.state_district || addr.town || addr.state || '';
  const postcode = addr.postcode ? ` - ${addr.postcode}` : '';
  return [primary, city].filter(Boolean).join(', ') + postcode;
};

const formatPhotonPlace = (props) => {
  const primary = props.name || props.street || props.district || props.locality;
  const area = props.district || props.locality || '';
  const city = props.city || props.county || props.state || '';
  const postcode = props.postcode ? ` - ${props.postcode}` : '';
  const parts = [primary, area !== primary ? area : '', city !== primary && city !== area ? city : ''].filter(Boolean);
  return parts.join(', ') + postcode;
};

const getDistanceKm = (lat1, lon1, lat2, lon2) => {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
};

const formatDistance = (km) => {
  if (km == null || Number.isNaN(km)) return '';
  if (km < 1) return `${Math.round(km * 1000)} m`;
  if (km < 100) return `${km.toFixed(1)} km`;
  return `${Math.round(km)} km`;
};

const LocationModal = () => {
  const {
    isLocationModalOpen,
    setIsLocationModalOpen,
    currentLocation,
    coordinates,
    updateLocation,
    savedPresets
  } = useLocationContext();
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState('');
  const [userGeo, setUserGeo] = useState({ lat: null, lon: null, countryCode: 'in', city: '' });
  const debounceRef = useRef(null);

  const fetchIpGeoInfo = async () => {
    try {
      const res = await fetch('https://ipwho.is/');
      if (res.ok) {
        const data = await res.json();
        if (data && data.success !== false && (data.city || data.region)) {
          const postal = data.postal ? ` - ${data.postal}` : '';
          return {
            label: [data.city, data.region].filter(Boolean).join(', ') + postal,
            lat: Number(data.latitude) || null,
            lon: Number(data.longitude) || null,
            countryCode: (data.country_code || 'in').toLowerCase(),
            city: data.city || ''
          };
        }
      }
    } catch {
      // Fall through to secondary provider
    }

    try {
      const res = await fetch('https://ipapi.co/json/');
      if (res.ok) {
        const data = await res.json();
        if (data && (data.city || data.region)) {
          const postal = data.postal ? ` - ${data.postal}` : '';
          return {
            label: [data.city, data.region].filter(Boolean).join(', ') + postal,
            lat: Number(data.latitude) || null,
            lon: Number(data.longitude) || null,
            countryCode: (data.country_code || 'in').toLowerCase(),
            city: data.city || ''
          };
        }
      }
    } catch {
      // Ignore
    }
    return null;
  };

  useEffect(() => {
    if (!isLocationModalOpen) {
      setQuery('');
      setSuggestions([]);
      setGeoError('');
      return;
    }

    let cancelled = false;
    fetchIpGeoInfo().then((info) => {
      if (!cancelled && info) {
        setUserGeo((prev) => ({
          lat: prev.lat ?? info.lat,
          lon: prev.lon ?? info.lon,
          countryCode: info.countryCode || 'in',
          city: info.city || prev.city
        }));
      }
    });

    if (navigator.geolocation && window.isSecureContext) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (!cancelled) {
            setUserGeo((prev) => ({
              ...prev,
              lat: pos.coords.latitude,
              lon: pos.coords.longitude
            }));
          }
        },
        () => {},
        { timeout: 5000 }
      );
    }

    return () => {
      cancelled = true;
    };
  }, [isLocationModalOpen]);

  // Dual-engine autocomplete (Photon fuzzy POI + Nominatim address) restricted to user's country & sorted nearest-first
  useEffect(() => {
    const trimmed = query.trim();
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (trimmed.length < 2) {
      setSuggestions([]);
      setSearching(false);
      return;
    }

    setSearching(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const targetCountry = (userGeo.countryCode || 'in').toUpperCase();
        const searchWithCity = userGeo.city && !trimmed.toLowerCase().includes(userGeo.city.toLowerCase())
          ? `${trimmed} ${userGeo.city}`
          : trimmed;

        const photonParams = new URLSearchParams({ q: searchWithCity, limit: '10' });
        if (userGeo.lat != null && userGeo.lon != null) {
          photonParams.set('lat', String(userGeo.lat));
          photonParams.set('lon', String(userGeo.lon));
        }

        const nomParams = new URLSearchParams({
          format: 'jsonv2',
          addressdetails: '1',
          limit: '8',
          countrycodes: userGeo.countryCode || 'in',
          q: trimmed
        });
        if (userGeo.lat != null && userGeo.lon != null) {
          const delta = 0.5;
          nomParams.set(
            'viewbox',
            `${userGeo.lon - delta},${userGeo.lat + delta},${userGeo.lon + delta},${userGeo.lat - delta}`
          );
          nomParams.set('bounded', '0');
        }

        const [photonRes, nomRes] = await Promise.allSettled([
          fetch(`https://photon.komoot.io/api/?${photonParams.toString()}`),
          fetch(`https://nominatim.openstreetmap.org/search?${nomParams.toString()}`, {
            headers: { Accept: 'application/json' }
          })
        ]);

        const combined = [];
        const seen = new Set();

        if (photonRes.status === 'fulfilled' && photonRes.value.ok) {
          const pData = await photonRes.value.json();
          for (const feat of pData.features || []) {
            const props = feat.properties || {};
            if ((props.countrycode || '').toUpperCase() !== targetCountry) continue;
            const [pLon, pLat] = feat.geometry?.coordinates || [];
            const title = formatPhotonPlace(props);
            if (!title || seen.has(title.toLowerCase())) continue;
            seen.add(title.toLowerCase());
            const distanceKm =
              userGeo.lat != null && userGeo.lon != null && pLat != null && pLon != null
                ? getDistanceKm(userGeo.lat, userGeo.lon, Number(pLat), Number(pLon))
                : null;
            combined.push({
              id: `ph-${props.osm_id || title}`,
              title,
              subtitle: [props.street, props.district, props.city, props.state].filter(Boolean).join(', '),
              lat: pLat != null ? Number(pLat) : null,
              lng: pLon != null ? Number(pLon) : null,
              distanceKm
            });
          }
        }

        if (nomRes.status === 'fulfilled' && nomRes.value.ok) {
          const nData = await nomRes.value.json();
          for (const place of Array.isArray(nData) ? nData : []) {
            const title = formatNominatimPlace(place);
            if (!title || seen.has(title.toLowerCase())) continue;
            seen.add(title.toLowerCase());
            const pLat = Number(place.lat);
            const pLon = Number(place.lon);
            const distanceKm =
              userGeo.lat != null && userGeo.lon != null && !Number.isNaN(pLat) && !Number.isNaN(pLon)
                ? getDistanceKm(userGeo.lat, userGeo.lon, pLat, pLon)
                : null;
            combined.push({
              id: `nom-${place.place_id}`,
              title,
              subtitle: place.display_name,
              lat: !Number.isNaN(pLat) ? pLat : null,
              lng: !Number.isNaN(pLon) ? pLon : null,
              distanceKm
            });
          }
        }

        combined.sort((a, b) => {
          if (a.distanceKm == null && b.distanceKm == null) return 0;
          if (a.distanceKm == null) return 1;
          if (b.distanceKm == null) return -1;
          return a.distanceKm - b.distanceKm;
        });

        setSuggestions(combined.slice(0, 6));
      } catch {
        setSuggestions([]);
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, userGeo.lat, userGeo.lon, userGeo.countryCode, userGeo.city]);

  if (!isLocationModalOpen) return null;

  const handleUseCurrentLocation = async () => {
    setGeoError('');
    setLocating(true);

    if (navigator.geolocation && window.isSecureContext) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const { latitude, longitude } = pos.coords;
          setUserGeo((prev) => ({ ...prev, lat: latitude, lon: longitude }));
          try {
            const res = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&addressdetails=1`,
              { headers: { Accept: 'application/json' } }
            );
            if (res.ok) {
              const data = await res.json();
              const formatted = formatNominatimPlace(data);
              updateLocation(formatted || `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`, {
                lat: latitude,
                lng: longitude
              });
            } else {
              updateLocation(`${latitude.toFixed(4)}, ${longitude.toFixed(4)}`, {
                lat: latitude,
                lng: longitude
              });
            }
          } catch {
            updateLocation(`${latitude.toFixed(4)}, ${longitude.toFixed(4)}`, {
              lat: latitude,
              lng: longitude
            });
          } finally {
            setLocating(false);
          }
        },
        async () => {
          const ipInfo = await fetchIpGeoInfo();
          setLocating(false);
          if (ipInfo?.label) {
            updateLocation(
              ipInfo.label,
              ipInfo.lat != null && ipInfo.lon != null ? { lat: ipInfo.lat, lng: ipInfo.lon } : null
            );
          } else {
            setGeoError('Could not detect location automatically. Please search your area above.');
          }
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
      return;
    }

    const ipInfo = await fetchIpGeoInfo();
    setLocating(false);
    if (ipInfo?.label) {
      updateLocation(ipInfo.label);
    } else {
      setGeoError('Could not detect location automatically. Please search your area above.');
    }
  };

  const customLabel =
    query.trim().length >= 2
      ? userGeo.city && !query.trim().toLowerCase().includes(userGeo.city.toLowerCase())
        ? `${query.trim()}, ${userGeo.city}`
        : query.trim()
      : '';

  const handleCustomSubmit = (e) => {
    e.preventDefault();
    if (suggestions.length > 0) {
      updateLocation(suggestions[0].title);
    } else if (customLabel) {
      updateLocation(customLabel);
    }
  };

  const matchingPresets = query.trim()
    ? savedPresets.filter((p) =>
        `${p.label} ${p.address} ${p.city} ${p.pincode}`.toLowerCase().includes(query.trim().toLowerCase())
      )
    : savedPresets;

  return (
    <Modal
      isOpen={isLocationModalOpen}
      onClose={() => setIsLocationModalOpen(false)}
      title="Select Delivery Location"
      maxWidth="480px"
    >
      <div className="qb-location-modal">
        <form onSubmit={handleCustomSubmit} className="qb-location-modal__form">
          <div className="qb-location-modal__input-wrap">
            <Search size={16} className="qb-location-modal__input-icon" />
            <input
              type="text"
              className="qb-location-modal__input"
              placeholder={userGeo.city ? `Search area in ${userGeo.city} or India` : 'Search area, street, city or PIN code'}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />
            {searching && <Loader2 size={15} className="qb-location-modal__spinner" />}
          </div>
        </form>

        <button
          type="button"
          className="qb-location-modal__gps-btn"
          onClick={handleUseCurrentLocation}
          disabled={locating}
        >
          {locating ? <Loader2 size={15} className="btn-spinner" /> : <Navigation size={15} />}
          <span>{locating ? 'Detecting your location...' : 'Use current location'}</span>
        </button>

        <div
          style={{
            fontSize: '12px',
            padding: '7px 12px',
            borderRadius: '10px',
            background: coordinates ? '#EBF7EE' : '#FEF3C7',
            color: coordinates ? '#1B873F' : '#B45309',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}
        >
          <span>
            {coordinates
              ? `GPS Coordinates Active: ${coordinates.lat.toFixed(5)}, ${coordinates.lng.toFixed(5)}`
              : 'GPS coordinates not set — tap "Use current location"'}
          </span>
        </div>

        {geoError && <div className="qb-location-modal__error">{geoError}</div>}

        {suggestions.length > 0 && (
          <div>
            <span className="qb-location-modal__section-label">
              {userGeo.lat != null ? 'Nearby places' : 'Search suggestions'}
            </span>
            <div className="qb-location-modal__list">
              {suggestions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="qb-location-modal__item"
                  onClick={() =>
                    updateLocation(
                      item.title,
                      item.lat != null && item.lng != null ? { lat: item.lat, lng: item.lng } : null
                    )
                  }
                >
                  <div className="qb-location-modal__item-left">
                    <MapPin size={16} className="qb-location-modal__item-icon" />
                    <div>
                      <div className="qb-location-modal__item-title">{item.title}</div>
                      <div className="qb-location-modal__item-addr">{item.subtitle}</div>
                    </div>
                  </div>
                  {item.distanceKm != null && (
                    <span className="qb-location-modal__dist">{formatDistance(item.distanceKm)}</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {customLabel && (
          <button
            type="button"
            className="qb-location-modal__custom-btn"
            onClick={() => updateLocation(customLabel)}
          >
            <Plus size={15} />
            <span>Use "{customLabel}"</span>
          </button>
        )}

        <div>
          <span className="qb-location-modal__section-label">Saved & popular zones</span>
          <div className="qb-location-modal__list">
            {matchingPresets.map((preset, idx) => {
              const full = `${preset.address}, ${preset.city} - ${preset.pincode}`;
              const isCurrent = currentLocation === full || currentLocation.includes(preset.address);
              return (
                <button
                  key={idx}
                  type="button"
                  className={`qb-location-modal__item ${isCurrent ? 'qb-location-modal__item--active' : ''}`}
                  onClick={() =>
                    updateLocation(
                      full,
                      preset.lat != null && preset.lng != null ? { lat: preset.lat, lng: preset.lng } : null
                    )
                  }
                >
                  <div className="qb-location-modal__item-left">
                    <MapPin size={16} className="qb-location-modal__item-icon" />
                    <div>
                      <div className="qb-location-modal__item-title">{preset.label}</div>
                      <div className="qb-location-modal__item-addr">{preset.address}, {preset.city}</div>
                    </div>
                  </div>
                  {isCurrent && <Check size={16} className="qb-location-modal__check" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default LocationModal;
