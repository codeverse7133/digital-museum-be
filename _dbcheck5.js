const fs = require('fs');
const { Client } = require('pg');
const raw = fs.readFileSync('.env', 'utf8');
const line = raw.split(/\r?\n/).find((l) => l.startsWith('DATABASE_URL='));
const url = line.slice('DATABASE_URL='.length).trim().replace(/^["']|["']$/g, '');
const c = new Client({ connectionString: url });
c.connect()
  .then(async () => {
    for (const t of ['artifact_media', 'media_assets', 'narrations', 'collections', 'collection_artifacts', 'content_sources', 'virtual_tours', 'tour_scenes']) {
      const n = await c.query(`select count(*)::int as n from ${t}`);
      console.log(t, '=', n.rows[0].n);
    }
    const media = await c.query(
      `select m.id, m.original_name, m.public_url, m.media_type, am.artifact_id, am.role
       from artifact_media am join media_assets m on m.id = am.media_asset_id limit 20`,
    );
    console.log('ARTIFACT_MEDIA:', JSON.stringify(media.rows, null, 2));
    const nar = await c.query('select id, artifact_id, title, left(text_content, 80) as text from narrations limit 10');
    console.log('NARRATIONS:', JSON.stringify(nar.rows, null, 2));
    const col = await c.query('select id, museum_id, title, slug, status from collections limit 20');
    console.log('COLLECTIONS:', JSON.stringify(col.rows, null, 2));
    const cols = await c.query("select column_name from information_schema.columns where table_name='museums' order by ordinal_position");
    console.log('MUSEUM COLS:', cols.rows.map((r) => r.column_name).join(', '));
    await c.end();
  })
  .catch((e) => {
    console.error('DB FAIL:', e.code || e.message);
    process.exit(1);
  });
