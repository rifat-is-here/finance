async function testEndpoints() {
    console.log('=== TESTING API ENDPOINTS ===\n');
    
    // Test 1: Transactions
    try {
        const res1 = await fetch('http://localhost:4000/api/transactions');
        const data1 = await res1.json();
        console.log('✅ /api/transactions');
        console.log(`   Status: ${res1.status}`);
        console.log(`   Count: ${data1.length}`);
        if (data1.length > 0) {
            console.log(`   Sample keys: ${Object.keys(data1[0]).join(', ')}`);
            console.log(`   First item date: ${data1[0].date}`);
        }
    } catch (e) {
        console.log('❌ /api/transactions FAILED:', e.message);
    }
    
    console.log('');
    
    // Test 2: Agunan
    try {
        const res2 = await fetch('http://localhost:4000/api/agunan');
        const data2 = await res2.json();
        console.log('✅ /api/agunan');
        console.log(`   Status: ${res2.status}`);
        console.log(`   Count: ${data2.length}`);
        if (data2.length > 0) {
            console.log(`   Sample keys: ${Object.keys(data2[0]).join(', ')}`);
            console.log(`   First item: ${JSON.stringify(data2[0], null, 2)}`);
        }
    } catch (e) {
        console.log('❌ /api/agunan FAILED:', e.message);
    }
    
    console.log('\n=== TEST COMPLETE ===');
}

testEndpoints();
