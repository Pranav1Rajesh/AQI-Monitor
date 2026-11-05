const data = {
    name: "Manual Test City",
    aqi: 75,
    pollutants: { pm25: { v: 24 } },
    history_today: [{ label: "12 PM", aqi: 70 }],
    history_week: [],
    history_month: []
};

async function testBackendProxy() {
    try {
        console.log("Testing Backend Proxy (5000 -> 5001)...");
        const response = await fetch("http://localhost:5000/api/report", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data)
        });

        if (response.ok) {
            const buffer = await response.arrayBuffer();
            console.log(`✅ Success! Received PDF (${buffer.byteLength} bytes)`);
        } else {
            const text = await response.text();
            console.log(`❌ Backend Error (${response.status}): ${text}`);
        }
    } catch (err) {
        console.log(`❌ Proxy test failed: ${err.message}`);
    }
}

testBackendProxy();
