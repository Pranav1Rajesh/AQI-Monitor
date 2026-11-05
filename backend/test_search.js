
const API_KEY = "da058b90a661afc9e04e9dca3f9a02916dda2361";

async function checkCity(city) {
    console.log(`\n--- Testing: ${city} ---`);
    const searchUrl = `https://api.waqi.info/search/?keyword=${encodeURIComponent(city)}&token=${API_KEY}`;
    try {
        const res = await fetch(searchUrl);
        const json = await res.json();
        console.log(`Status: ${json.status}`);
        if (json.data) {
            console.log(`Results found: ${json.data.length}`);
            if (json.data.length > 0) {
                console.log(`Top result: ${json.data[0].station.name} (UID: ${json.data[0].uid})`);
            }
        }
    } catch (e) {
        console.error("Error:", e.message);
    }
}

async function run() {
    await checkCity("Delhi");
    await checkCity("Madurai");
    await checkCity("Chengalpattu");
}

run();
