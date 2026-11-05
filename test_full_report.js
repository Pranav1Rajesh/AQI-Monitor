const cityData = {
    name: "Test City Full",
    aqi: 156,
    pollutants: {
        pm25: { v: 65 },
        no2: { v: 20 },
        so2: { v: 5 }
    },
    history_today: [{ label: "12 PM", aqi: 150 }, { label: "1 PM", aqi: 155 }],
    history_week: [{ label: "Mon", aqi: 140 }, { label: "Tue", aqi: 160 }],
    history_month: [{ label: "Day 1", aqi: 130 }, { label: "Day 2", aqi: 145 }]
};

async function testFullReport() {
    try {
        console.log("Testing Full Multi-Page Report Generation...");
        const response = await fetch("http://127.0.0.1:5001/generate_report", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(cityData)
        });

        if (response.ok) {
            console.log("✅ Success! Python produced the full report.");
        } else {
            const text = await response.text();
            console.log(`❌ Python Error: ${text}`);
        }
    } catch (err) {
        console.log(`❌ Connection Error: ${err.message}`);
    }
}

testFullReport();
