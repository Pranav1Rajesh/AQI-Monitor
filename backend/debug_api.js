
const API_KEY = "da058b90a661afc9e04e9dca3f9a02916dda2361";
const cities = ["Delhi", "Mumbai", "Bangalore", "Chennai", "Kolkata", "Hyderabad", "Pune"];
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

async function run() {
    console.log("--- 1. Checking External API ---");
    let allGood = true;
    for (const city of cities) {
        const url = `https://api.waqi.info/feed/${encodeURIComponent(city)}/?token=${API_KEY}`;
        try {
            const res = await fetch(url);
            const text = await res.text();
            try {
                const json = JSON.parse(text);
                if (json.status !== 'ok') {
                    console.log(`❌ ${city}: API Error ${json.status} - ${json.data}`);
                    allGood = false;
                }
            } catch {
                console.log(`❌ ${city}: returned HTML/Non-JSON. Status: ${res.status}`);
                console.log(`Preview: ${text.substring(0, 50).replace(/\n/g, ' ')}`);
                allGood = false;
            }
        } catch (e) {
            console.log(`❌ ${city}: Network Error - ${e.message}`);
            allGood = false;
        }
    }
    if (allGood) console.log("✅ All external API calls passed.");

    console.log("\n--- 2. Checking Local Server (http://localhost:5000/api/aqi) ---");
    try {
        const res = await fetch("http://localhost:5000/api/aqi");
        console.log(`Status: ${res.status}`);
        const text = await res.text();
        try {
            JSON.parse(text);
            console.log("✅ Local Server returned valid JSON.");
        } catch {
            console.log("❌ Local Server returned invalid JSON.");
            console.log(`Preview: ${text.substring(0, 100).replace(/\n/g, ' ')}`);
        }
    } catch (e) {
        console.log(`❌ Local Server Connect Failed: ${e.message}`);
    }
}

run();
