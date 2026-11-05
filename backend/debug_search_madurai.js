
const API_KEY = "da058b90a661afc9e04e9dca3f9a02916dda2361";
const query = "Madurai";

async function test() {
    const url = `https://api.waqi.info/search/?keyword=${encodeURIComponent(query)}&token=${API_KEY}`;
    console.log("Fetching Search:", url);
    const res = await fetch(url);
    const json = await res.json();
    console.log(JSON.stringify(json, null, 2));
}

test();
