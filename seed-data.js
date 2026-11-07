/**
 * Seed dữ liệu mẫu cho bảo tàng số Hải trình.
 * Chạy: node seed-data.js (trong thư mục digital-museum-be)
 */
const { Client } = require('pg');
const bcrypt = require('bcrypt');

const url =
  process.env.DATABASE_URL ||
  'postgresql://neondb_owner:npg_DUY3Ce6VGzQy@ep-blue-surf-beumt5sl-pooler.c-9.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require';

const ADMIN_EMAIL = 'admin@museum.local';
const ADMIN_PASSWORD = 'Admin@12345';

const artifacts = [
  {
    slug: 'tu-lieu-ve-quan-dao-hoang-sa',
    code: 'HT.HV.001',
    title: 'Tư liệu về quần đảo Hoàng Sa',
    theme: 'hoang-sa',
    kind: 'document',
    collection: 'Chủ quyền trên biển',
    summary: 'Mục tư liệu về quần đảo Hoàng Sa. Nguồn và niên đại đang chờ đối chiếu.',
    description:
      'Mục này dành cho văn bản và hình ảnh tư liệu về quần đảo Hoàng Sa. Nội dung chi tiết sẽ được bổ sung sau khi đối chiếu hồ sơ gốc.',
    dateNote: 'Niên đại chưa xác định',
    narration:
      'Đây là lời dẫn mẫu về tư liệu Hoàng Sa. Nội dung lịch sử sẽ được thay bằng lời dẫn đã thẩm định khi có nguồn gốc rõ ràng.',
    imageUrl: '',
    imageCredit: '',
    audioUrl: '',
  },
  {
    slug: 'mau-tru-moc-danh-dau-diem-tren-dao',
    code: 'HT.HV.002',
    title: 'Mẫu trụ mốc đánh dấu điểm trên đảo',
    theme: 'truong-sa',
    kind: 'marker',
    collection: 'Chủ quyền trên biển',
    summary:
      'Mô hình minh họa cách một trụ mốc được dựng để đánh dấu điểm trên đảo. Không phải hiện vật thật.',
    description:
      'Mô hình minh họa dùng để giải thích cấu trúc một trụ mốc. Hồ sơ về trụ mốc thật thuộc quần đảo Trường Sa sẽ được bổ sung khi có nguồn đã thẩm định.',
    dateNote: 'Mô hình minh họa, không có niên đại',
    narration:
      'Mô hình này minh họa cấu trúc chung của một trụ mốc: phần đế, thân đứng và dải nhận diện. Đây không phải hiện vật thật.',
    imageUrl: '',
    imageCredit: '',
    audioUrl: '',
  },
  {
    slug: 'hai-do-ven-bo',
    code: 'HT.HV.003',
    title: 'Hải đồ ven bờ',
    theme: 'ban-do',
    kind: 'chart',
    collection: 'Bản đồ & hải trình',
    summary:
      'Hải đồ minh họa thể hiện đường bờ và các điểm neo đậu. Chưa phải tài liệu đã thẩm định.',
    description:
      'Bản hải đồ mẫu dùng để trình diễn cách đọc đường bờ, luồng lạch và điểm neo. Không dùng làm căn cứ lịch sử.',
    dateNote: 'Bản trình diễn, không có niên đại',
    narration:
      'Hải đồ này dùng để trình diễn cách đọc đường bờ, luồng lạch và điểm neo. Đây là bản mẫu, không dùng làm căn cứ lịch sử.',
    imageUrl: '',
    imageCredit: '',
    audioUrl: '',
  },
  {
    slug: 'la-ban-di-bien',
    code: 'HT.HV.004',
    title: 'La bàn đi biển',
    theme: 'dung-cu',
    kind: 'compass',
    collection: 'Dụng cụ vượt biển',
    summary:
      'Mặt chia độ và kim chỉ hướng giúp người đi biển đọc phương hướng. Niên đại chưa xác định.',
    description:
      'Mặt chia độ và kim chỉ hướng đặt trong hộp bảo vệ. Nơi chế tác và thời điểm sử dụng cần đối chiếu với hồ sơ gốc.',
    dateNote: 'Niên đại và nơi chế tác chưa xác định',
    narration:
      'Mặt chia độ và kim chỉ hướng giúp người đi biển xác định phương hướng. Niên đại và nơi chế tác của chiếc la bàn này đang chờ đối chiếu.',
    imageUrl: '',
    imageCredit: '',
    audioUrl: '',
  },
  {
    slug: 'kinh-luc-phan',
    code: 'HT.HV.005',
    title: 'Kính lục phân',
    theme: 'truong-sa',
    kind: 'sextant',
    collection: 'Dụng cụ vượt biển',
    summary:
      'Dụng cụ đo góc dạng cung với ống ngắm và thang chia độ. Lịch sử sử dụng cần đối chiếu.',
    description:
      'Dụng cụ đo góc giữa đường chân trời và thiên thể, dùng để ước lượng vị trí trên biển. Hồ sơ chế tác đang chờ bổ sung.',
    dateNote: 'Niên đại chưa xác định',
    narration:
      'Kính lục phân đo góc giữa đường chân trời và thiên thể, từ đó hỗ trợ ước lượng vị trí trên biển. Hồ sơ chế tác đang chờ bổ sung.',
    imageUrl: '',
    imageCredit: '',
    audioUrl: '',
  },
  {
    slug: 'mo-hinh-thuyen-buom-ven-bo',
    code: 'HT.HV.006',
    title: 'Mô hình thuyền buồm ven bờ',
    theme: 'dung-cu',
    kind: 'sailboat',
    collection: 'Thuyền & hải trình',
    summary:
      'Mô hình thể hiện thân thuyền, cột buồm và dây chằng của một phương tiện đi biển.',
    description:
      'Mô hình dùng để quan sát cấu trúc thân thuyền và hệ cột buồm. Kích thước thu nhỏ, không phản ánh một chiếc thuyền cụ thể.',
    dateNote: 'Mô hình minh họa, không có niên đại',
    narration:
      'Mô hình thuyền buồm này cho thấy thân thuyền, cột buồm và dây chằng. Kích thước thu nhỏ, không phản ánh một chiếc thuyền cụ thể.',
    imageUrl: '',
    imageCredit: '',
    audioUrl: '',
  },
  {
    slug: 'ban-do-bo-bien-dong-duong-hoang-sa',
    code: 'HT.HV.007',
    title: 'Bản đồ bờ biển Đông Dương có ghi cụm đảo Hoàng Sa',
    theme: 'hoang-sa',
    kind: 'chart',
    collection: 'Bản đồ & hải trình',
    summary:
      'Bản đồ cổ thể hiện chủ quyền xuyên suốt của Việt Nam đối với các quần đảo Hoàng Sa và Trường Sa ở Biển Đông.',
    description:
      'Ảnh tư liệu chụp bản đồ khắc với tiêu đề "Kaart van de Kusten van Kochinchine, van Tunquin, en Gedeeltelyk van de Chinesse-Kust". Khung đỏ trên ảnh khoanh vùng cụm đảo giữa biển, gần các nhãn "Les Paracels" và "De Paracelles". Người vẽ, năm khắc và bản in cần đối chiếu với hồ sơ gốc trước khi dùng làm căn cứ lịch sử.',
    dateNote: 'Niên đại chưa xác định trong ảnh tư liệu, cần đối chiếu',
    narration:
      'Hệ thống bản đồ cổ thể hiện chủ quyền xuyên suốt của Việt Nam đối với các quần đảo Hoàng Sa và Trường Sa ở Biển Đông ít nhất từ thế kỷ 15. Bản đồ và thư tịch là nguồn tham khảo quan trọng, cần tiếp tục đối chiếu với hồ sơ gốc.',
    imageUrl:
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSNbz_5Zo9QHQwBj2LMYl_d_IH-0fF8wPvW4B_5HLWfqKZZKM_xwXkJEh0&s=10',
    imageCredit: 'BEFEO, sđd, tập XXXVI, 1936 (theo chú thích trên ảnh tư liệu)',
    audioUrl: '',
  },
];

async function main() {
  const client = new Client({ connectionString: url });
  await client.connect();

  // 1. Bổ sung các cột trình diễn nếu chưa có (an toàn trước khi TypeORM synchronize)
  await client.query(`
    ALTER TABLE artifacts
      ADD COLUMN IF NOT EXISTS theme varchar(50),
      ADD COLUMN IF NOT EXISTS kind varchar(50),
      ADD COLUMN IF NOT EXISTS collection_label varchar(250),
      ADD COLUMN IF NOT EXISTS narration text,
      ADD COLUMN IF NOT EXISTS image_url text,
      ADD COLUMN IF NOT EXISTS image_credit varchar(250),
      ADD COLUMN IF NOT EXISTS audio_url text,
      ADD COLUMN IF NOT EXISTS verification jsonb
  `);

  // 2. Bảo tàng mặc định
  const museumRes = await client.query('SELECT id FROM museums ORDER BY created_at ASC LIMIT 1');
  let museumId;
  if (museumRes.rowCount === 0) {
    const created = await client.query(
      `INSERT INTO museums (name, slug, description, address, status)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [
        'Bảo tàng số Hải trình',
        'bao-tang-so-hai-trinh',
        'Bảo tàng số về biển đảo Việt Nam.',
        'Việt Nam',
        'published',
      ],
    );
    museumId = created.rows[0].id;
  } else {
    museumId = museumRes.rows[0].id;
    await client.query(
      `UPDATE museums
       SET description = COALESCE(description, $2),
           address = COALESCE(address, $3),
           website_url = COALESCE(website_url, $4),
           contact_email = COALESCE(contact_email, $5),
           status = 'published',
           updated_at = now()
       WHERE id = $1`,
      [
        museumId,
        'Bảo tàng số về biển đảo Việt Nam. Khám phá hiện vật, tư liệu và không gian 360°.',
        'Việt Nam',
        'https://hai-trinh.local',
        'lienhe@hai-trinh.local',
      ],
    );
  }
  console.log('Museum:', museumId);

  // 3. Tài khoản quản trị
  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 10);
  const userRes = await client.query('SELECT id FROM users WHERE email = $1', [ADMIN_EMAIL]);
  let adminId;
  if (userRes.rowCount === 0) {
    const created = await client.query(
      `INSERT INTO users (email, password_hash, display_name, platform_role, status)
       VALUES ($1, $2, $3, 'admin', 'active') RETURNING id`,
      [ADMIN_EMAIL, passwordHash, 'Quản trị viên'],
    );
    adminId = created.rows[0].id;
  } else {
    adminId = userRes.rows[0].id;
    await client.query(
      `UPDATE users SET password_hash = $2, platform_role = 'admin', status = 'active' WHERE id = $1`,
      [adminId, passwordHash],
    );
  }
  console.log('Admin user:', ADMIN_EMAIL, '/', ADMIN_PASSWORD);

  // 4. Hiện vật
  for (const item of artifacts) {
    await client.query(
      `INSERT INTO artifacts
        (museum_id, accession_number, title, slug, summary, description,
         date_display, category, theme, kind, collection_label, narration,
         image_url, image_credit, audio_url, verification, status, published_at, created_by, updated_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16::jsonb,$17,now(),$18,$18)
       ON CONFLICT ON CONSTRAINT uq_artifacts_museum_slug
       DO UPDATE SET
         accession_number = EXCLUDED.accession_number,
         title = EXCLUDED.title,
         summary = EXCLUDED.summary,
         description = EXCLUDED.description,
         date_display = EXCLUDED.date_display,
         category = EXCLUDED.category,
         theme = EXCLUDED.theme,
         kind = EXCLUDED.kind,
         collection_label = EXCLUDED.collection_label,
         narration = EXCLUDED.narration,
         image_url = EXCLUDED.image_url,
         image_credit = EXCLUDED.image_credit,
         audio_url = EXCLUDED.audio_url,
         verification = EXCLUDED.verification,
         status = EXCLUDED.status,
         published_at = COALESCE(artifacts.published_at, now()),
         updated_by = EXCLUDED.updated_by,
         updated_at = now()`,
      [
        museumId,
        item.code,
        item.title,
        item.slug,
        item.summary,
        item.description,
        item.dateNote,
        item.kind,
        item.theme,
        item.kind,
        item.collection,
        item.narration,
        item.imageUrl || null,
        item.imageCredit || null,
        item.audioUrl || null,
        JSON.stringify({
          status: 'draft',
          sources: [],
          reviewer: '',
          reviewedAt: '',
        }),
        'published',
        adminId,
      ],
    );
  }
  console.log('Artifacts seeded:', artifacts.length);

  const count = await client.query('SELECT count(*)::int AS n FROM artifacts');
  console.log('Tổng hiện vật hiện có:', count.rows[0].n);

  await client.end();
  console.log('✅ Seed hoàn tất');
}

main().catch((error) => {
  console.error('❌ Seed thất bại:', error);
  process.exit(1);
});
