const axios = require('axios');

async function testApi() {
    try {
        console.log('Testing API Endpoints...');
        
        // 1. Transactions
        try {
            const txRes = await axios.get('http://localhost:4000/api/transactions');
            console.log(`✅ /api/transactions Status: ${txRes.status}`);
            console.log(`📊 Transaction Count: ${txRes.data.length}`);
            if(txRes.data.length > 0) {
                console.log('Sample Transaction:', txRes.data[0]);
            } else {
                console.log('⚠️ No Transactions Found!');
            }
        } catch (e) { console.error('❌ Transactions Error:', e.message); }

        // 2. Agunan
        try {
            const agRes = await axios.get('http://localhost:4000/api/agunan');
            console.log(`✅ /api/agunan Status: ${agRes.status}`);
            console.log(`📊 Agunan Count: ${agRes.data.length}`);
            if(agRes.data.length > 0) {
                console.log('Sample Agunan:', agRes.data[0]);
            } else {
                console.log('⚠️ No Agunan Found!');
            }
        } catch (e) { console.error('❌ Agunan Error:', e.message); }

    } catch (e) {
        console.error('Fatal Error:', e);
    }
}

testApi();
