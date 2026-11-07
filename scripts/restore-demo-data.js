const { DataSource } = require('typeorm');
const dotenv = require('dotenv');
const path = require('path');
dotenv.config({ path: path.join(__dirname, '..', '.env') });
const ds = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});
ds.initialize().then(async () => {
  await ds.query("UPDATE artifacts SET status = 'published' WHERE status = 'archived'");
  await ds.query("UPDATE collections SET status = 'published' WHERE status = 'archived' OR status = 'draft'");
  await ds.query("UPDATE exhibitions SET status = 'published' WHERE status = 'archived'");
  await ds.query("UPDATE virtual_tours SET status = 'published' WHERE status = 'archived'");
  const tours = await ds.query("SELECT id, title, status FROM virtual_tours");
  console.log('Virtual tours now:', tours);
  const collections = await ds.query("SELECT id, title, status FROM collections");
  console.log('Collections now:', collections);
  const exhibitions = await ds.query("SELECT id, title, status FROM exhibitions");
  console.log('Exhibitions now:', exhibitions);
  await ds.destroy();
  console.log('Done.');
}).catch(e => {
  console.error('Error:', e);
});
