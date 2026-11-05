
const API_KEY = "da058b90a661afc9e04e9dca3f9a02916dda2361";
const city = "Madurai";

async function test() {
    console.log(`Geocoding ${city}...`);
    const geoUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(city)}&format=json&limit=1`;
    // nominatim requires user-agent
    const geoRes = await fetch(geoUrl, { headers: { 'User-Agent': 'AQI-Monitor-Test/1.0' } });
    const geoJson = await geoRes.json();

    if (geoJson && geoJson.length > 0) {
        const { lat, lon } = geoJson[0];
        console.log(`Found coords: ${lat}, ${lon}`);

        const waqiUrl = `https://api.waqi.info/feed/geo:${lat};${lon}/?token=${API_KEY}`;
        console.log(`Fetching WAQI Geo: ${waqiUrl}`);
        const waqiRes = await fetch(waqiUrl);
        const waqiJson = await waqiRes.json();

        console.log("WAQI Status:", waqiJson.status);
        if (waqiJson.status === 'ok') {
            console.log("Station:", waqiJson.data.city.name);
            console.log("AQI:", waqiJson.data.aqi);
        } else {
            console.log("WAQI Error:", waqiJson.data);
        }
    } else {
        console.log("Nominatim found nothing.");
    }
}

test();
