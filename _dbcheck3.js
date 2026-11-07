const fs = require('fs');
const { Client } = require('pg');

const raw = fs.readFileSync('.env', 'utf8');
const line = raw.split(/\r?\n/).find((l) => l.startsWith('DATABASE_URL='));
if (!line) {
  console.error('No DATABASE_URL in .env');
  process.exit(1);
}
const url = line.slice('DATABASE_URL='.length).trim().replace(/^["']|["']$/g, '');
try {
  const parsed = new URL(url);
  console.log('DB user:', parsed.username, '| host:', parsed.host, '| db:', parsed.pathname);
} catch (e) {
  console.error('Invalid DATABASE_URL format');
  process.exit(1);
}

const c = new Client({ connectionString: url });
c.connect()
  .then(async () => {
    const r = await c.query('select count(*)::int as n from artifacts');
    const m = await c.query('select count(*)::int as n from museums');
    console.log('OK artifacts:', r.rows[0].n, 'museums:', m.rows[0].n);
    await c.end();
  })
  .catch((e) => {
    console.error('DB FAIL:', e.code || e.message);
    process.exit(1);
  });
