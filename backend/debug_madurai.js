
const API_KEY = "da058b90a661afc9e04e9dca3f9a02916dda2361";
const city = "madurai"; // lowercase

async function test() {
    const url = `https://api.waqi.info/feed/${city}/?token=${API_KEY}`;
    console.log("Fetching:", url);
    const res = await fetch(url);
    const json = await res.json();
    console.log(JSON.stringify(json, null, 2));
}

test();
