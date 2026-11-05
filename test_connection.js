const cityData = {
    name: "Test City",
    aqi: 42,
    pollutants: { pm25: { v: 10 }, no2: { v: 5 } }
};

async function testReport() {
    try {
        console.log("Testing connection to Python service...");
        const response = await fetch("http://127.0.0.1:5001/generate_report", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(cityData)
        });

        if (response.ok) {
            console.log("✅ Success! Python service is reachable.");
        } else {
            const text = await response.text();
            console.log(`❌ Python service error (${response.status}): ${text}`);
        }
    } catch (err) {
        console.log(`❌ Failed to connect to Python service: ${err.message}`);
    }
}

testReport();
