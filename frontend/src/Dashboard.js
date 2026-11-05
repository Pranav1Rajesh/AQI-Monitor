import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { POLLUTION_FACTS } from './facts';

// Standard Card Component with Dynamic Backgrounds
const CityDetailCard = ({ data, onDownload }) => {
    const { name, aqi, pollutants, time, dominentpol } = data;

    const getColor = (aqi) => {
        if (aqi <= 50) return '#009966';
        if (aqi <= 100) return '#ffde33';
        if (aqi <= 150) return '#ff9933';
        if (aqi <= 200) return '#cc0033';
        if (aqi <= 300) return '#660099';
        return '#7e0023';
    };

    const getBgClass = (aqi) => {
        if (aqi <= 50) return 'bg-good';
        if (aqi <= 100) return 'bg-moderate';
        if (aqi <= 150) return 'bg-sensitive';
        if (aqi <= 200) return 'bg-unhealthy';
        if (aqi <= 300) return 'bg-very-unhealthy';
        return 'bg-hazardous';
    };

    const getStatus = (aqi) => {
        if (aqi <= 50) return 'Good';
        if (aqi <= 100) return 'Moderate';
        if (aqi <= 150) return 'Unhealthy (Sensitive)';
        if (aqi <= 200) return 'Unhealthy';
        if (aqi <= 300) return 'Very Unhealthy';
        return 'Hazardous';
    };

    return (
        <div className={`glass-card dashboard-card ${getBgClass(aqi)}`}>
            <div className="card-header">
                <h2 style={{ color: 'inherit' }}>{name}</h2>
                <span className="time-badge" style={{ background: 'rgba(255,255,255,0.3)', color: 'inherit' }}>{new Date(time).toLocaleTimeString()}</span>
            </div>

            <div className="aqi-display">
                <div className="aqi-circle" style={{ background: 'rgba(255,255,255,0.9)' }}>
                    <span className="aqi-number">{aqi}</span>
                    <span className="aqi-label">AQI</span>
                </div>
                <div className="status-container">
                    <div className="status-text" style={{ color: 'inherit' }}>{getStatus(aqi)}</div>
                    <div className="dominant-pol" style={{ opacity: 0.9 }}>Primary Pollutant: {dominentpol || 'N/A'}</div>
                </div>
            </div>

            <div className="click-hint" style={{ color: 'inherit' }}>
                Tap for Details ➜
            </div>

            <div style={{ marginTop: 'auto', paddingTop: '15px' }}>
                <button
                    className="map-btn"
                    onClick={(e) => {
                        e.stopPropagation();
                        onDownload(data);
                    }}
                    style={{
                        backgroundColor: 'rgba(255,255,255,0.9)',
                        color: getColor(aqi),
                        width: '100%',
                        fontSize: '0.8rem',
                        padding: '8px'
                    }}
                >
                    📄 Download PDF
                </button>
            </div>
        </div>
    );
};

const AQILegend = () => (
    <div className="aqi-legend">
        <div className="legend-item"><div className="legend-color bg-good"></div>Good (0-50)</div>
        <div className="legend-item"><div className="legend-color bg-moderate"></div>Moderate (51-100)</div>
        <div className="legend-item"><div className="legend-color bg-sensitive"></div>Sensitive (101-150)</div>
        <div className="legend-item"><div className="legend-color bg-unhealthy"></div>Unhealthy (151-200)</div>
        <div className="legend-item"><div className="legend-color bg-very-unhealthy"></div>Very Unhealthy (201-300)</div>
        <div className="legend-item"><div className="legend-color bg-hazardous"></div>Hazardous (300+)</div>
    </div>
);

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

function Dashboard() {
    const [dashboardCities, setDashboardCities] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [quote, setQuote] = useState('');
    const navigate = useNavigate();

    const downloadReport = async (cityData) => {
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
        }
    };

    const fetchDashboard = () => {
        setLoading(true);
        // Pick a random quote
        setQuote(POLLUTION_FACTS[Math.floor(Math.random() * POLLUTION_FACTS.length)]);

        // Min delay of 5.5s
        const delayPromise = new Promise(resolve => setTimeout(resolve, 3000));
        const fetchPromise = fetch('http://127.0.0.1:5000/api/aqi').then(res => res.json());

        Promise.all([fetchPromise, delayPromise])
            .then(([data]) => {
                if (Array.isArray(data)) {
                    setDashboardCities(data);
                } else {
                    console.error("API Error Response:", data);
                    setError(data.details ? `${data.error}: ${data.details}` : (data.error || "Unexpected response from server"));
                }
                setLoading(false);
            })
            .catch(err => {
                console.error(err);
                setError("Failed to load dashboard.");
                setLoading(false);
            });
    };

    const [suggestions, setSuggestions] = useState([]);
    const [showSuggestions, setShowSuggestions] = useState(false);

    // Debounced Search Handler
    useEffect(() => {
        const timer = setTimeout(() => {
            if (searchQuery.length > 2) {
                fetch(`http://127.0.0.1:5000/api/search?q=${encodeURIComponent(searchQuery)}`)
                    .then(res => res.json())
                    .then(data => {
                        setSuggestions(data);
                        setShowSuggestions(true);
                    })
                    .catch(err => console.error("Suggestion Error:", err));
            } else {
                setSuggestions([]);
                setShowSuggestions(false);
            }
        }, 300); // 300ms debounce

        return () => clearTimeout(timer);
    }, [searchQuery]);

    const handleSearch = (e) => {
        e.preventDefault();
        if (!searchQuery.trim()) return;
        // Close suggestions logic
        setShowSuggestions(false);
        navigate(`/city/${searchQuery}`);
    };

    const handleSuggestionClick = (name) => {
        setSearchQuery(name);
        setShowSuggestions(false);
        navigate(`/city/${name}`);
    };

    useEffect(() => {
        fetchDashboard();
    }, []);

    return (
        <div className="App">
            <div className="overlay"></div>
            <div className="content-wrapper">
                <header className="app-header">
                    <h1>Air Quality Monitor <span className="pro-badge">PRO</span></h1>
                    <div className="search-container" style={{ position: 'relative' }}>
                        <form onSubmit={handleSearch} className="search-bar">
                            <input
                                type="text"
                                placeholder="Search city..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                onFocus={() => searchQuery.length > 2 && setShowSuggestions(true)}
                                onBlur={() => setTimeout(() => setShowSuggestions(false), 200)} // Delay to allow click
                            />
                            <button type="submit">🔍</button>
                        </form>

                        {/* Suggestions Dropdown */}
                        {showSuggestions && suggestions.length > 0 && (
                            <ul className="suggestions-dropdown" style={{
                                position: 'absolute',
                                top: '100%',
                                left: 0,
                                right: 0,
                                background: 'rgba(255, 255, 255, 0.95)',
                                backdropFilter: 'blur(10px)',
                                borderRadius: '15px',
                                marginTop: '10px',
                                boxShadow: '0 10px 30px rgba(0,0,0,0.1)',
                                listStyle: 'none',
                                padding: '10px 0',
                                margin: '10px 0 0 0',
                                zIndex: 1000,
                                maxHeight: '300px',
                                overflowY: 'auto'
                            }}>
                                {suggestions.map((s) => (
                                    <li
                                        key={s.uid}
                                        onClick={() => handleSuggestionClick(s.name)}
                                        style={{
                                            padding: '10px 20px',
                                            cursor: 'pointer',
                                            borderBottom: '1px solid rgba(0,0,0,0.05)',
                                            fontSize: '0.9rem',
                                            color: '#333',
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                            transition: 'background 0.2s'
                                        }}
                                        onMouseEnter={(e) => e.target.style.background = 'rgba(0,0,0,0.05)'}
                                        onMouseLeave={(e) => e.target.style.background = 'transparent'}
                                    >
                                        <span>{s.name}</span>
                                        {s.aqi !== '-' && <span style={{
                                            background: '#333',
                                            color: '#fff',
                                            padding: '2px 6px',
                                            borderRadius: '10px',
                                            fontSize: '0.7rem'
                                        }}>{s.aqi}</span>}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </header>

                <main>
                    <AQILegend />

                    {loading && (
                        <div className="loader-container">
                            <div className="radar-spinner"></div>
                            <div className="loader-text">Scanning Air Quality...</div>
                            <div className="loader-quote" style={{ marginTop: '15px', fontStyle: 'italic', opacity: 0.7, color: '#555', maxWidth: '600px', textAlign: 'center' }}>
                                "{quote}"
                            </div>
                        </div>
                    )}
                    {error && <div className="error-banner">{error}</div>}

                    {!loading && !error && (
                        <div className="dashboard-grid fade-in">
                            {dashboardCities.map(city => (
                                <div key={city.name} onClick={() => navigate(`/city/${city.name}`)} style={{ cursor: 'pointer' }}>
                                    <CityDetailCard data={city} onDownload={downloadReport} />
                                </div>
                            ))}
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
}

export default Dashboard;
