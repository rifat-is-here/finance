const mysql = require('mysql2/promise');
async function run() {
    let c = await mysql.createConnection({host:'localhost',user:'root',password:'',database:'kpt_cooperative'});
    await c.query("INSERT IGNORE INTO master_jabatan VALUES ('01','Anggota')");
    await c.query("INSERT IGNORE INTO master_kelompok VALUES ('01','Kelompok 1')");
    await c.query("INSERT IGNORE INTO master_wilayah VALUES ('01','Wilayah 1')");
    await c.query("INSERT IGNORE INTO master_tempat_tinggal VALUES ('01','Tempat 1')");
    console.log('✅ Base codes inserted.');
    await c.end();
}
run();
