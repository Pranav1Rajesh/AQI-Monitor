
const API_KEY = "da058b90a661afc9e04e9dca3f9a02916dda2361";

async function check(q) {
    const url = `https://api.waqi.info/search/?keyword=${encodeURIComponent(q)}&token=${API_KEY}`;
    console.log(`Searching: ${q}`);
    try {
        const res = await fetch(url);
        const json = await res.json();
        if (json.data && json.data.length > 0) {
            console.log(`FOUND! First: ${json.data[0].station.name} (UID: ${json.data[0].uid})`);
        } else {
            console.log(`NOT FOUND.`);
        }
    } catch (e) { console.log("Error", e.message); }
}

async function test() {
    await check("Madurai");
    await check("Madurai, India");
    await check("Uchapatti");
    await check("Tamil Nadu");
}

test();
