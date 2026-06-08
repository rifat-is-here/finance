const axios = require('axios');

async function checkAgunan() {
    try {
        const res = await axios.get('http://localhost:4000/api/agunan');
        console.log('Status:', res.status);
        console.log('Count:', res.data.length);
        if (res.data.length > 0) {
            console.log('First Item keys:', Object.keys(res.data[0]));
            console.log('First Item sample:', res.data[0]);
        } else {
            console.log('DATA IS EMPTY ARRAY []');
        }
    } catch (e) {
        console.error('Error:', e.message);
    }
}

checkAgunan();
