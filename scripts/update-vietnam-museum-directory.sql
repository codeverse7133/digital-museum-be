-- Run only when the old demo seed has already been inserted.
-- This updates the two seeded museum rows, adds two more Vietnamese museums,
-- and archives the fictional sample content so it is not shown publicly.

UPDATE museums
SET name = 'Bảo tàng Lịch sử Quốc gia',
    slug = 'bao-tang-lich-su-quoc-gia',
    description = 'Bảo tàng nghiên cứu, sưu tầm, khai quật khảo cổ học, quản lý, bảo quản, trưng bày và giới thiệu di sản văn hóa, hiện vật về lịch sử Việt Nam.',
    address = 'Số 1 Tràng Tiền và 216 Trần Quang Khải, Hà Nội',
    website_url = 'https://baotanglichsu.vn/vi',
    status = 'active',
    updated_at = NOW()
WHERE id = '20000000-0000-4000-8000-000000000001';

UPDATE museums
SET name = 'Bảo tàng Dân tộc học Việt Nam',
    slug = 'bao-tang-dan-toc-hoc-viet-nam',
    description = 'Bảo tàng giới thiệu văn hóa các cộng đồng dân tộc Việt Nam thông qua trưng bày, nghiên cứu, hoạt động giáo dục và trải nghiệm.',
    address = 'Đường Nguyễn Văn Huyên, Nghĩa Đô, Hà Nội',
    website_url = 'https://vme.org.vn/',
    status = 'active',
    updated_at = NOW()
WHERE id = '20000000-0000-4000-8000-000000000002';

INSERT INTO museums (id, name, slug, description, address, website_url, status, created_at, updated_at)
VALUES
('20000000-0000-4000-8000-000000000003', 'Bảo tàng Mỹ thuật Việt Nam', 'bao-tang-my-thuat-viet-nam', 'Bảo tàng lưu giữ, bảo quản, trưng bày và giới thiệu các tài liệu, hiện vật, tác phẩm mỹ thuật tiêu biểu của Việt Nam.', '66 Nguyễn Thái Học, Ba Đình, Hà Nội', 'https://vnfam.vn/', 'active', NOW(), NOW()),
('20000000-0000-4000-8000-000000000004', 'Bảo tàng Đà Nẵng', 'bao-tang-da-nang', 'Không gian giới thiệu lịch sử, văn hóa và các bộ sưu tập của thành phố Đà Nẵng.', '31 Trần Phú, phường Hải Châu, Đà Nẵng', 'https://www.baotangdanang.vn/', 'active', NOW(), NOW())
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  description = EXCLUDED.description,
  address = EXCLUDED.address,
  website_url = EXCLUDED.website_url,
  status = EXCLUDED.status,
  updated_at = NOW();

UPDATE artifacts
SET status = 'archived', published_at = NULL, updated_at = NOW()
WHERE accession_number LIKE 'DEMO-%';

UPDATE collections
SET status = 'archived', published_at = NULL, updated_at = NOW()
WHERE slug IN ('hai-trinh-giao-thuong', 'nghe-thuyen-truyen-thong');

UPDATE exhibitions
SET status = 'archived', published_at = NULL, updated_at = NOW()
WHERE slug IN ('theo-dau-hai-trinh', 'nhip-song-cua-bien');

UPDATE virtual_tours
SET status = 'archived', published_at = NULL, updated_at = NOW()
WHERE slug = 'khong-gian-hai-trinh';
