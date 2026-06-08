async function testApi() {
    try {
        console.log('Testing API Endpoints with fetch...');
        
        // 1. Transactions
        try {
            const res = await fetch('http://localhost:4000/api/transactions');
            console.log(`✅ /api/transactions Status: ${res.status}`);
            const data = await res.json();
            console.log(`📊 Transaction Count: ${data.length}`);
            if(data.length > 0) console.log('Sample Tx:', data[0]);
        } catch (e) { console.error('❌ Transactions Error:', e.message); }

        // 2. Agunan
        try {
            const res = await fetch('http://localhost:4000/api/agunan');
            console.log(`✅ /api/agunan Status: ${res.status}`);
            const data = await res.json();
            console.log(`📊 Agunan Count: ${data.length}`);
            if(data.length > 0) console.log('Sample Agunan:', data[0]);
        } catch (e) { console.error('❌ Agunan Error:', e.message); }

    } catch (e) { console.error('Fatal:', e); }
}

testApi();
