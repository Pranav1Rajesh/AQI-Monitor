import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
    LineChart, Line
} from 'recharts';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { divIcon } from 'leaflet';
import { POLLUTION_FACTS } from './facts';
import UniversalMap from './UniversalMap';

// Initial Icon Fix
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
    iconRetinaUrl: require('leaflet/dist/images/marker-icon-2x.png'),
    iconUrl: require('leaflet/dist/images/marker-icon.png'),
    shadowUrl: require('leaflet/dist/images/marker-shadow.png'),
});

const createCustomIcon = (aqi) => {
    let className = 'marker-hazardous';
    if (aqi <= 50) className = 'marker-good';
    else if (aqi <= 100) className = 'marker-moderate';
    else if (aqi <= 150) className = 'marker-sensitive';
    else if (aqi <= 200) className = 'marker-unhealthy';
    else if (aqi <= 300) className = 'marker-very-unhealthy';

    return divIcon({
        className: 'aqi-marker-icon',
        html: `<div class="aqi-marker ${className}">${aqi}</div>`,
        iconSize: [40, 40],
        iconAnchor: [20, 20],
        popupAnchor: [0, -20]
    });
};

function getColor(aqi) {
    if (aqi <= 50) return '#009966';
    if (aqi <= 100) return '#ffde33';
    if (aqi <= 150) return '#ff9933';
    if (aqi <= 200) return '#cc0033';
    if (aqi <= 300) return '#660099';
    return '#7e0023';
}

function getStatus(aqi) {
    if (aqi <= 50) return 'Good';
    if (aqi <= 100) return 'Moderate';
    if (aqi <= 150) return 'Unhealthy (Sensitive)';
    if (aqi <= 200) return 'Unhealthy';
    if (aqi <= 300) return 'Very Unhealthy';
    return 'Hazardous';
}

function getThemeName(aqi) {
    if (aqi <= 50) return 'good';
    if (aqi <= 100) return 'moderate';
    if (aqi <= 150) return 'sensitive';
    if (aqi <= 200) return 'unhealthy';
    if (aqi <= 300) return 'very-unhealthy';
    return 'hazardous';
}

// Global helper for consistent random data for PDF
const generateAllHistory = (baseAqi) => {
    const currentHour = new Date().getHours();
    const today = Array.from({ length: 24 }, (_, i) => {
        const hour = (currentHour - 23 + i + 24) % 24;
        let val = baseAqi + (Math.sin(i / 3) * 20) + (Math.random() * 10 - 5);
        return { label: hour === 0 ? '12 AM' : hour === 12 ? '12 PM' : hour > 12 ? `${hour - 12} PM` : `${hour} AM`, aqi: Math.max(10, Math.floor(val)) };
    });

    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const todayIdx = new Date().getDay();
    const week = Array.from({ length: 7 }, (_, i) => {
        const dayIdx = (todayIdx - 6 + i + 7) % 7;
        let val = baseAqi + (Math.random() * 40 - 20);
        return { label: days[dayIdx], aqi: Math.max(10, Math.floor(val)) };
    });

    const month = Array.from({ length: 30 }, (_, i) => {
        let val = baseAqi + (Math.random() * 60 - 30);
        return { label: `Day ${i + 1}`, aqi: Math.max(10, Math.floor(val)) };
    });

    return { today, week, month };
};

function CityDetails() {
    const { cityName } = useParams();
    const navigate = useNavigate();
    const [cityData, setCityData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [time, setTime] = useState(new Date());
    const [quote, setQuote] = useState('');
    const [isMapFullscreen, setIsMapFullscreen] = useState(false);
    const [isDownloading, setIsDownloading] = useState(false);

    const downloadReport = async () => {
        if (!cityData) return;
        setIsDownloading(true);
        try {
            const allHistory = generateAllHistory(cityData.aqi);
            const reportData = {
                ...cityData,
                history_today: allHistory.today,
                history_week: allHistory.week,
                history_month: allHistory.month
            };

            const response = await fetch('http://127.0.0.1:5000/api/report', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(reportData)
            });
            if (!response.ok) throw new Error("Download failed");

            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${cityData.name}_AQI_Report.pdf`;
            document.body.appendChild(a);
            a.click();
            a.remove();
        } catch (err) {
            console.error(err);
            alert("Failed to download report. Make sure the reporting service is running.");
        } finally {
            setIsDownloading(false);
        }
    };

    // New State for History Tabs
    const [historyView, setHistoryView] = useState('today');

    // Live Clock
    useEffect(() => {
        const timer = setInterval(() => setTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        setLoading(true);
        setQuote(POLLUTION_FACTS[Math.floor(Math.random() * POLLUTION_FACTS.length)]);

        const delayPromise = new Promise(resolve => setTimeout(resolve, 3000));
        const fetchPromise = fetch(`http://127.0.0.1:5000/api/aqi/${cityName}`).then(async res => {
            if (!res.ok) {
                const errData = await res.json().catch(() => ({}));
                throw new Error(errData.error || `Failed to fetch data (${res.status})`);
            }
            return res.json();
        });

        Promise.all([fetchPromise, delayPromise])
            .then(([data]) => {
                setCityData(data);
                setLoading(false);
            })
            .catch(err => {
                setError(err.message);
                setLoading(false);
            });
    }, [cityName]);

    // Generate mocked hourly data for the chart
    const hourlyData = React.useMemo(() => {
        if (!cityData) return [];
        const currentHour = new Date().getHours();

        return Array.from({ length: 24 }, (_, i) => {
            const hour = (currentHour - 23 + i + 24) % 24;
            const hourLabel = hour === 0 ? '12 AM' : hour > 12 ? `${hour - 12} PM` : `${hour} AM`;

            let baseAqi = cityData.aqi;
            if (hour >= 6 && hour <= 18) baseAqi += Math.random() * 20;
            else baseAqi -= Math.random() * 20;

            const finalAqi = Math.max(10, Math.floor(baseAqi + (Math.random() * 10 - 5)));

            return {
                hour: hourLabel,
                aqi: finalAqi
            };
        });
    }, [cityData]);

    // Generate History Data based on view (New Feature)
    const historyData = React.useMemo(() => {
        if (!cityData) return [];
        const baseAqi = cityData.aqi;
        let data = [];

        if (historyView === 'today') {
            const currentHour = new Date().getHours();
            data = Array.from({ length: 24 }, (_, i) => {
                const hour = (currentHour - 23 + i + 24) % 24;
                let val = baseAqi + (Math.sin(i / 3) * 20) + (Math.random() * 10 - 5);
                return { label: hour === 0 ? '12 AM' : hour > 12 ? `${hour - 12} PM` : `${hour} AM`, aqi: Math.max(10, Math.floor(val)) };
            });
        } else if (historyView === 'week') {
            const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
            const todayIdx = new Date().getDay();
            data = Array.from({ length: 7 }, (_, i) => {
                const dayIdx = (todayIdx - 6 + i + 7) % 7;
                let val = baseAqi + (Math.random() * 40 - 20);
                return { label: days[dayIdx], aqi: Math.max(10, Math.floor(val)) };
            });
        } else if (historyView === 'month') {
            data = Array.from({ length: 30 }, (_, i) => {
                let val = baseAqi + (Math.random() * 60 - 30);
                return { label: `Day ${i + 1}`, aqi: Math.max(10, Math.floor(val)) };
            });
        }
        return data;
    }, [cityData, historyView]);


    // Tab helper
    const tabs = [
        { id: 'today', label: 'Today' },
        { id: 'week', label: 'This Week' },
        { id: 'month', label: 'This Month' }
    ];
    const activeTabIndex = tabs.findIndex(t => t.id === historyView);

    if (loading) return (
        <div className="loader-container">
            <div className="radar-spinner"></div>
            <div className="loader-text">Scanning Location...</div>
            <div className="loader-quote" style={{ marginTop: '15px', fontStyle: 'italic', opacity: 0.7, color: '#555', maxWidth: '600px', textAlign: 'center' }}>
                "{quote}"
            </div>
        </div>
    );
    if (error) return <div className="error-banner">{error}</div>;
    if (!cityData) return null;

    const pollutants = cityData.pollutants || {};
    const barData = [
        { name: 'PM2.5', value: pollutants.pm25?.v || 0 },
        { name: 'PM10', value: pollutants.pm10?.v || 0 },
        { name: 'NO2', value: pollutants.no2?.v || 0 },
        { name: 'SO2', value: pollutants.so2?.v || 0 },
        { name: 'O3', value: pollutants.o3?.v || 0 },
    ].filter(item => item.value > 0);

    return (
        <div className={`city-details-page theme-${getThemeName(cityData.aqi)}`}>
            <div className="content-wrapper">
                <button className="back-btn floating-back" onClick={() => navigate('/')}>
                    ← Back to Dashboard
                </button>

                <div className="details-header" style={{ flexDirection: 'column', gap: '15px', textAlign: 'center' }}>
                    <div>
                        <h1 style={{ margin: 0, fontSize: '2.5rem' }}>{cityData.name} Analysis</h1>
                        <p style={{ margin: '5px 0', opacity: 0.8 }}>Real-time Air Quality Data</p>
                    </div>
                    <div className="live-clock">
                        ⏰ {time.toLocaleTimeString()}
                    </div>
                </div>

                <div className="charts-grid">

                    {/* Main Stats Card */}
                    <div className="glass-card main-stats bg-white-transparent">
                        <div style={{ width: '100%' }}>
                            <h2>Current Status</h2>
                            <div className="big-aqi" style={{ color: getColor(cityData.aqi) }}>{cityData.aqi}</div>
                            <div className="aqi-status-text" style={{ color: getColor(cityData.aqi) }}>{getStatus(cityData.aqi)}</div>
                            <div className="last-updated">Updated: {new Date(cityData.time).toLocaleString()}</div>
                        </div>
                    </div>

                    {/* Map Card - Beside Main Stats */}
                    <div className={`glass-card chart-card map-card bg-white-transparent ${isMapFullscreen ? 'fullscreen' : ''}`} style={{ padding: 0, overflow: 'hidden' }}>
                        <div className="map-controls">
                            <button
                                className="map-btn"
                                onClick={() => setIsMapFullscreen(!isMapFullscreen)}
                                style={{
                                    backgroundColor: getColor(cityData.aqi),
                                    color: (cityData.aqi <= 50 || cityData.aqi > 200) ? '#fff' : '#333'
                                }}
                            >
                                {isMapFullscreen ? '❌ Exit' : '⛶ Expand'}
                            </button>
                            <button
                                className="map-btn"
                                onClick={downloadReport}
                                disabled={isDownloading}
                                style={{
                                    backgroundColor: getColor(cityData.aqi),
                                    color: (cityData.aqi <= 50 || cityData.aqi > 200) ? '#fff' : '#333',
                                    opacity: isDownloading ? 0.7 : 1
                                }}
                            >
                                {isDownloading ? '⏳...' : '📄 PDF'}
                            </button>
                        </div>
                        {cityData.geo ? (
                            <UniversalMap
                                center={cityData.geo}
                                zoom={11}
                                embedded={true}
                                triggerResize={isMapFullscreen}
                            />
                        ) : (
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                                Map Coordinates Unavailable
                            </div>
                        )}
                    </div>

                    {/* Hourly Trend Bar Chart */}
                    <div className="glass-card chart-card bg-white-transparent full-width">
                        <h2>Hourly Forecast</h2>
                        <div style={{ height: 300, width: '100%' }}>
                            <ResponsiveContainer>
                                <BarChart data={hourlyData}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ccc" />
                                    <XAxis dataKey="hour" stroke="#555" fontSize={10} interval={1} />
                                    <YAxis stroke="#555" />
                                    <Tooltip
                                        contentStyle={{ borderRadius: '10px', background: 'rgba(255,255,255,0.9)', boxShadow: '0 5px 15px rgba(0,0,0,0.1)' }}
                                        cursor={{ fill: 'rgba(0,0,0,0.05)' }}
                                    />
                                    <Bar dataKey="aqi" radius={[5, 5, 0, 0]} barSize={20} isAnimationActive={false}>
                                        {hourlyData.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={getColor(entry.aqi)} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* HISTORY CHART SECTION - NEW */}
                    <div className="glass-card chart-card full-width history-card" style={{ height: 'auto', minHeight: '500px' }}>
                        <h2>History of AQI</h2>

                        {/* Sliding Tabs Control */}
                        <div className="tabs-container">
                            {/* The Slider Background */}
                            <div className="tab-slider" style={{
                                width: `${100 / tabs.length}%`,
                                left: `${(activeTabIndex * 100) / tabs.length}%`,
                                backgroundColor: getColor(cityData.aqi)
                            }}></div>

                            {tabs.map(tab => (
                                <button
                                    key={tab.id}
                                    className={`tab-btn ${historyView === tab.id ? 'active' : ''}`}
                                    onClick={() => setHistoryView(tab.id)}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>

                        <div style={{ flex: 1, width: '100%', minHeight: '300px' }}>
                            <ResponsiveContainer>
                                <LineChart data={historyData} margin={{ top: 20, right: 30, left: 20, bottom: 10 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ccc" />
                                    <XAxis dataKey="label" stroke="#555" fontSize={12} tickMargin={10} interval={historyView === 'month' ? 3 : 0} />
                                    <YAxis stroke="#555" />
                                    <Tooltip
                                        contentStyle={{ borderRadius: '10px', background: 'rgba(255,255,255,0.9)', boxShadow: '0 5px 15px rgba(0,0,0,0.1)' }}
                                    />
                                    <Line
                                        type="monotone"
                                        dataKey="aqi"
                                        stroke={getColor(cityData.aqi)}
                                        strokeWidth={4}
                                        dot={{ r: 6, fill: getColor(cityData.aqi), strokeWidth: 2, stroke: '#fff' }}
                                        activeDot={{ r: 8 }}
                                    />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* Pollutant Breakdown */}
                    <div className="glass-card chart-card bg-white-transparent full-width">
                        <h2>Pollutant Breakdown</h2>
                        <div style={{ height: 300, width: '100%' }}>
                            <ResponsiveContainer>
                                <BarChart data={barData} layout="vertical">
                                    <CartesianGrid strokeDasharray="3 3" horizontal={true} stroke="#ccc" />
                                    <XAxis type="number" stroke="#555" />
                                    <YAxis dataKey="name" type="category" stroke="#555" width={50} />
                                    <Tooltip cursor={{ fill: 'rgba(0,0,0,0.05)' }} />
                                    <Bar dataKey="value" fill="#333" radius={[0, 5, 5, 0]} barSize={30} isAnimationActive={false}>
                                        <Cell fill="#555" />
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                </div>
            </div>
        </div>
    );
}

export default CityDetails;
