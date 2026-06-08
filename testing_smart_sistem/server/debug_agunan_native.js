async function checkAgunan() {
    try {
        const res = await fetch('http://localhost:4000/api/agunan');
        const data = await res.json();
        console.log('Count:', data.length);
        if (data.length > 0) {
            console.log('First Item:', JSON.stringify(data[0], null, 2));
        }
    } catch (e) {
        console.error('Error:', e.message);
    }
}
checkAgunan();
