import React, { useState, useEffect, useCallback } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMapEvents } from 'react-leaflet';
import MarkerClusterGroup from 'react-leaflet-markercluster';
import 'leaflet/dist/leaflet.css';
import './UniversalMap.css';
import L from 'leaflet';
import { useNavigate } from 'react-router-dom';

// Fix Leaflet Icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
    iconRetinaUrl: require('leaflet/dist/images/marker-icon-2x.png'),
    iconUrl: require('leaflet/dist/images/marker-icon.png'),
    shadowUrl: require('leaflet/dist/images/marker-shadow.png'),
});

function getMarkerClass(aqi) {
    if (aqi === '-' || aqi === null || isNaN(aqi)) return 'marker-moderate'; // Default fallback
    if (aqi <= 50) return 'marker-good';
    if (aqi <= 100) return 'marker-moderate';
    if (aqi <= 150) return 'marker-sensitive';
    if (aqi <= 200) return 'marker-unhealthy';
    if (aqi <= 300) return 'marker-very-unhealthy';
    return 'marker-hazardous';
}

const createCustomIcon = (aqi) => {
    const displayAqi = (aqi === '-' || aqi === null || isNaN(aqi)) ? '?' : aqi;
    return L.divIcon({
        className: 'aqi-marker-icon',
        html: `<div class="aqi-marker ${getMarkerClass(aqi)}">${displayAqi}</div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 15],
        popupAnchor: [0, -15]
    });
};

// Internal Controller for programmatic map updates
function UniversalMapController({ center, zoom, triggerResize }) {
    const map = useMapEvents({});

    // Handle Center/Zoom updates
    useEffect(() => {
        if (center) {
            map.flyTo(center, zoom || 10, { duration: 1.5 });

            // Calculate roughly +/- 0.5 degrees for bounds (approx 50km)
            // This keeps the user focused on the city but allows seeing nearby areas
            const bounds = L.latLngBounds(
                [center[0] - 0.5, center[1] - 0.5], // SouthWest
                [center[0] + 0.5, center[1] + 0.5]  // NorthEast
            );

            // Apply bounds slightly loosely
            map.setMaxBounds(bounds.pad(0.5));
            map.setMinZoom(9); // Don't allow zooming out too far (to world view)
        }
    }, [center, zoom, map]);

    // Handle Resize triggers (e.g. expanding to fullscreen)
    useEffect(() => {
        const timer = setTimeout(() => {
            map.invalidateSize();
        }, 100);
        return () => clearTimeout(timer);
    }, [triggerResize, map]);

    return null;
}

// Component to handle map events (move/zoom)
function MapEvents({ onBoundsChange }) {
    const map = useMapEvents({
        moveend: () => {
            const bounds = map.getBounds();
            onBoundsChange(bounds);
        },
        // Trigger once on load
        load: () => {
            const bounds = map.getBounds();
            onBoundsChange(bounds);
        }
    });

    // Initial load trigger workaround
    useEffect(() => {
        const bounds = map.getBounds();
        onBoundsChange(bounds);
    }, [map, onBoundsChange]);

    return null;
}

const UniversalMap = (props) => {
    const navigate = useNavigate();
    const [stations, setStations] = useState([]);
    const [loading, setLoading] = useState(false);

    const fetchStations = useCallback((bounds) => {
        setLoading(true);
        const { _southWest, _northEast } = bounds;
        const lat1 = _southWest.lat;
        const lng1 = _southWest.lng;
        const lat2 = _northEast.lat;
        const lng2 = _northEast.lng;

        fetch(`http://127.0.0.1:5000/api/aqi/bounds?lat1=${lat1}&lng1=${lng1}&lat2=${lat2}&lng2=${lng2}`)
            .then(res => res.json())
            .then(data => {
                if (Array.isArray(data)) {
                    setStations(data);
                }
                setLoading(false);
            })
            .catch(err => {
                console.error("Failed to fetch map data", err);
                setLoading(false);
            });
    }, []);

    return (
        <div style={{ height: props.embedded ? '100%' : '100vh', width: '100vw', position: 'relative' }}>
            {/* Back Button Overlay - Only show if NOT embedded */}
            {!props.embedded && (
                <div style={{
                    position: 'absolute',
                    top: '20px',
                    left: '20px',
                    zIndex: 1000,
                    background: 'white',
                    padding: '10px 20px',
                    borderRadius: '30px',
                    boxShadow: '0 4px 15px rgba(0,0,0,0.2)',
                    cursor: 'pointer',
                    fontWeight: 'bold'
                }} onClick={() => navigate('/')}>
                    ← Back to Dashboard
                </div>
            )}



            <MapContainer
                center={props.center || [20.5937, 78.9629]} // India Center default
                zoom={props.zoom || 5}
                style={{ height: '100%', width: '100%' }}
                minZoom={3}
            >
                <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />

                <MapEvents onBoundsChange={fetchStations} />
                <UniversalMapController center={props.center} zoom={props.zoom} triggerResize={props.triggerResize} />

                <MarkerClusterGroup
                    chunkedLoading
                    iconCreateFunction={(cluster) => {
                        const markers = cluster.getAllChildMarkers();
                        const totalAqi = markers.reduce((sum, marker) => {
                            // We store AQI in the marker's title option for easy access
                            return sum + (Number(marker.options.title) || 0);
                        }, 0);
                        const avgAqi = Math.round(totalAqi / markers.length);

                        return L.divIcon({
                            html: `<div class="aqi-marker ${getMarkerClass(avgAqi)}" style="width: 40px; height: 40px; font-size: 1.1rem; border-width: 3px;">${avgAqi}</div>`,
                            className: 'aqi-cluster-icon',
                            iconSize: [40, 40]
                        });
                    }}
                >
                    {stations.map(station => (
                        <Marker
                            key={station.id}
                            position={[station.lat, station.lng]}
                            icon={createCustomIcon(station.aqi)}
                            title={station.aqi.toString()} // Pass AQI as title for clustering calculation
                        >
                            <Popup>
                                <div style={{ textAlign: 'center' }}>
                                    <strong>{station.name}</strong>
                                    <div style={{ fontSize: '1.2rem', margin: '5px 0', fontWeight: 'bold' }}>
                                        AQI: {station.aqi}
                                    </div>
                                    <button
                                        onClick={() => navigate(`/city/${station.name.split(',')[0].trim()}`)}
                                        style={{
                                            border: 'none',
                                            background: '#007bff',
                                            color: 'white',
                                            padding: '5px 10px',
                                            borderRadius: '5px',
                                            cursor: 'pointer',
                                            marginTop: '5px'
                                        }}
                                    >
                                        View Details
                                    </button>
                                </div>
                            </Popup>
                        </Marker>
                    ))}
                </MarkerClusterGroup>
            </MapContainer>
        </div>
    );
};

export default React.memo(UniversalMap);
