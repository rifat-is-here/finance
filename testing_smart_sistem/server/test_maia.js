const axios = require('axios');

async function testMAIA() {
    try {
        const res = await axios.post('http://localhost:4000/api/ai/chat', {
            message: "Halo MAIA, ceritakan dong gimana kalau sapi-sapi di KPT liburan? Terus catat ya obrolan kita."
        });
        console.log('MAIA Response:', res.data.response);
    } catch (err) {
        console.error('Test failed:', err.message);
    }
}

testMAIA();
