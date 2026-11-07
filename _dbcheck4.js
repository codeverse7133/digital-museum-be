const fs = require('fs');
const { Client } = require('pg');
const raw = fs.readFileSync('.env', 'utf8');
const line = raw.split(/\r?\n/).find((l) => l.startsWith('DATABASE_URL='));
const url = line.slice('DATABASE_URL='.length).trim().replace(/^["']|["']$/g, '');

const c = new Client({ connectionString: url });
c.connect()
  .then(async () => {
    const cols = await c.query(
      "select column_name, data_type from information_schema.columns where table_name='artifacts' order by ordinal_position",
    );
    console.log('ARTIFACT COLS:', cols.rows.map((r) => r.column_name).join(', '));
    const a = await c.query('select * from artifacts order by created_at limit 10');
    console.log('ARTIFACTS:', JSON.stringify(a.rows, null, 2));
    const m = await c.query('select id,name,slug,status from museums order by created_at');
    console.log('MUSEUMS:', JSON.stringify(m.rows, null, 2));
    const u = await c.query('select id,email,display_name,platform_role,status from users');
    console.log('USERS:', JSON.stringify(u.rows, null, 2));
    await c.end();
  })
  .catch((e) => {
    console.error('DB FAIL:', e.code || e.message);
    process.exit(1);
  });
