import express from "express";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' })); // Enable JSON parsing with higher limit for reports

// Disable SSL verification for development to bypass "UNABLE_TO_VERIFY_LEAF_SIGNATURE"
// This is often needed in corporate networks or when using certain antivirus software.
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

app.get("/", (req, res) => {
  res.send(`
    <html>
      <head>
        <title>AQI Monitor Backend</title>
        <style>
          body { font-family: sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; background: #f0f2f5; }
          .container { text-align: center; padding: 2rem; background: white; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
          a { display: inline-block; margin-top: 1rem; padding: 10px 20px; background: #007bff; color: white; text-decoration: none; border-radius: 5px; }
          a:hover { background: #0056b3; }
        </style>
      </head>
      <body>
        <div class="container">
          <h1>Backend is Running</h1>
          <p>This is the API server. To view the dashboard, please visit the frontend.</p>
          <a href="http://localhost:3000">Go to Frontend (Localhost: 3000)</a>
        </div>
      </body>
    </html>
  `);
});

const API_KEY = "da058b90a661afc9e04e9dca3f9a02916dda2361";

const cities = [
  "Delhi",
  "Mumbai",
  "Bangalore",
  "Chennai",
  "Kolkata",
  "Hyderabad",
  "Pune",
  "Ahmedabad",
  "Jaipur"
];

// Common function to format API response
const formatData = (json, cityName) => {
  if (json.status !== "ok") return null;
  return {
    name: cityName || json.data.city.name,
    aqi: json.data.aqi,
    time: json.data.time.s,
    dominentpol: json.data.dominentpol,
    pollutants: json.data.iaqi, // Detailed pollutants like pm25, pm10, no2
    geo: json.data.city.geo, // coordinates [lat, long]
    attributions: json.data.attributions
  };
};

app.get("/api/aqi", async (req, res) => {
  try {
    const results = [];
    for (const city of cities) {
      const response = await fetch(
        `https://api.waqi.info/feed/${encodeURIComponent(city)}/?token=${API_KEY}`
      );
      const json = await response.json();
      const data = formatData(json, city);
      if (data) results.push(data);
    }
    res.json(results);
  } catch (err) {
    console.error("Backend Error:", err);
    // Return detailed error to frontend for debugging
    res.status(500).json({
      error: "Failed to fetch dashboard data",
      details: err.message,
      cause: err.cause ? err.cause.message : 'Unknown'
    });
  }
});

// New Endpoint: Get AQI by Bounds (Universal Map)
app.get("/api/aqi/bounds", async (req, res) => {
  try {
    const { lat1, lng1, lat2, lng2 } = req.query;
    if (!lat1 || !lng1 || !lat2 || !lng2) {
      return res.status(400).json({ error: "Missing bounds parameters" });
    }

    // WAQI Bounds API: https://api.waqi.info/map/bounds/?latlng=lat1,lng1,lat2,lng2&token=...
    const url = `https://api.waqi.info/map/bounds/?latlng=${lat1},${lng1},${lat2},${lng2}&token=${API_KEY}`;

    const response = await fetch(url);
    const json = await response.json();

    if (json.status !== "ok") {
      throw new Error(json.data || "Failed to fetch map data");
    }

    // Transform data for frontend
    // WAQI returns: [{ lat, lon, uid, aqi, station: { name, ... }}, ...]
    const data = json.data.map(station => ({
      id: station.uid,
      lat: station.lat,
      lng: station.lon,
      aqi: Number(station.aqi), // Ensure number
      name: station.station.name,
      time: new Date().toISOString() // WAQI map doesn't always give time, use current
    })).filter(s => !isNaN(s.aqi)); // Filter out invalid AQI

    res.json(data);
  } catch (err) {
    console.error("Bounds API Error:", err);
    res.status(500).json({ error: "Failed to fetch map data" });
  }
});

// New Endpoint: Search functionality
app.get("/api/aqi/:city", async (req, res) => {
  try {
    const city = req.params.city;
    console.log(`Searching for: ${city}`);

    // Strategy 1: Direct Feed Lookup
    let response = await fetch(
      `https://api.waqi.info/feed/${encodeURIComponent(city)}/?token=${API_KEY}`
    );
    let json = await response.json();

    if (json.status === "ok") {
      return res.json(formatData(json));
    }

    console.log(`Direct lookup failed for ${city}, trying search API...`);

    // Strategy 2: Search API
    const searchResponse = await fetch(
      `https://api.waqi.info/search/?keyword=${encodeURIComponent(city)}&token=${API_KEY}`
    );
    const searchJson = await searchResponse.json();

    if (searchJson.status === "ok" && searchJson.data.length > 0) {
      // Take the first result's uid and fetch feed
      const uid = searchJson.data[0].uid;
      console.log(`Found via search (UID: ${uid}). Fetching details...`);
      response = await fetch(
        `https://api.waqi.info/feed/@${uid}/?token=${API_KEY}`
      );
      json = await response.json();
      if (json.status === "ok") return res.json(formatData(json));
    }

    console.log(`Search API failed for ${city}, trying Geocoding fallback...`);

    // Strategy 3: Geocoding (Nominatim) -> Geo Feed
    // Use a unique User-Agent as required by Nominatim
    const geoResponse = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(city)}&format=json&limit=1`,
      { headers: { 'User-Agent': 'AQI-Monitor-App/1.0' } }
    );
    const geoJson = await geoResponse.json();

    if (geoJson && geoJson.length > 0) {
      const { lat, lon } = geoJson[0];
      console.log(`Geocoded ${city} to ${lat}, ${lon}. Fetching nearest station...`);

      response = await fetch(
        `https://api.waqi.info/feed/geo:${lat};${lon}/?token=${API_KEY}`
      );
      json = await response.json();

      if (json.status === "ok") {
        // Override the name to match user search (optional, or keep station name)
        const formatted = formatData(json);
        // Example: "Mendonsa Colony" might be returned, but user asked for "Madurai". 
        // We keep specific station name for accuracy but maybe client handles it.
        return res.json(formatted);
      }
    }

    // If all fail
    return res.status(404).json({ error: "City not found", details: "Tried Direct, Search, and Geolocation." });

  } catch (err) {
    console.error("Search Error:", err);
    res.status(500).json({ error: "Failed to search city", details: err.message });
  }
});

// New Endpoint: Autocomplete Search Proxy
app.get("/api/search", async (req, res) => {
  try {
    const query = req.query.q;
    if (!query) return res.json([]);

    const response = await fetch(
      `https://api.waqi.info/search/?keyword=${encodeURIComponent(query)}&token=${API_KEY}`
    );
    const json = await response.json();

    if (json.status === "ok") {
      // Return simplified list for suggestions
      const suggestions = json.data.map(item => ({
        name: item.station.name,
        uid: item.uid,
        aqi: item.aqi
      }));
      res.json(suggestions);
    } else {
      res.json([]);
    }
  } catch (err) {
    console.error("Autocomplete Error:", err);
    res.json([]);
  }
});

// New Endpoint: Get AQI by Bounds (Universal Map)

// New Endpoint: PDF Report Proxy
app.post("/api/report", async (req, res) => {
  try {
    const cityData = req.body;
    if (!cityData || !cityData.name) {
      console.error("[Report] Error: Missing City Data in Request Body. Ensure app.use(express.json()) is active.");
      return res.status(400).json({ error: "Missing city data" });
    }

    console.log(`[Report] Forwarding data for: ${cityData.name} to Python service...`);

    const reportResponse = await fetch("http://127.0.0.1:5001/generate_report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cityData)
    });

    if (!reportResponse.ok) {
      const errorText = await reportResponse.text();
      console.error(`[Report] Python Error: ${errorText}`);
      throw new Error(`Flask service failed: ${errorText}`);
    }

    const arrayBuffer = await reportResponse.arrayBuffer();
    const pdfBuffer = Buffer.from(arrayBuffer);
    console.log(`[Report] Success! PDF generated for ${cityData.name} (${pdfBuffer.length} bytes)`);

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${encodeURIComponent(cityData.name)}_Report.pdf"`);
    res.send(pdfBuffer);
  } catch (err) {
    console.error("[Report] Proxy Error:", err.message);
    res.status(500).json({ error: "Failed to generate report", details: err.message });
  }
});


app.listen(5000, () => {
  console.log("✅ Backend running at http://localhost:5000");
});
