import 'reflect-metadata';
import * as bcrypt from 'bcrypt';
import { AppDataSource } from './data-source';
import {
    Artifact,
    ArtifactMedia,
    Collection,
    CollectionArtifact,
    ContentSource,
    Exhibition,
    ExhibitionArtifact,
    Favorite,
    MediaAsset,
    Museum,
    MuseumMembership,
    Narration,
    TourHotspot,
    TourScene,
    User,
    VirtualTour,
} from '../entities';

const id = (group: string, n: number) => `${group}-0000-4000-8000-${String(n).padStart(12, '0')}`;
async function seed() {
    await AppDataSource.initialize();
    const passwordHash = await bcrypt.hash('DemoPass123!', 12);
    const users = [
        { id: id('10000000', 1), email: 'visitor@example.test', displayName: 'Demo Visitor', platformRole: null },
        { id: id('10000000', 2), email: 'editor@seaheritage.test', displayName: 'Demo Editor', platformRole: null },
        { id: id('10000000', 3), email: 'reviewer@seaheritage.test', displayName: 'Demo Reviewer', platformRole: null },
        { id: id('10000000', 4), email: 'admin@coastal.test', displayName: 'Demo Platform Admin', platformRole: 'platform_admin' },
    ];
    await AppDataSource.getRepository(User).save(
        users.map((x) => AppDataSource.getRepository(User).create({ ...x, passwordHash, status: 'active' })),
    );
    const museums = [
        {
            id: id('20000000', 1),
            name: 'Bảo tàng Lịch sử Quốc gia',
            slug: 'bao-tang-lich-su-quoc-gia',
            description:
                'Bảo tàng nghiên cứu, sưu tầm, khai quật khảo cổ học, quản lý, bảo quản, trưng bày và giới thiệu di sản văn hóa, hiện vật về lịch sử Việt Nam.',
            address: 'Số 1 Tràng Tiền và 216 Trần Quang Khải, Hà Nội',
            websiteUrl: 'https://baotanglichsu.vn/vi',
            status: 'active',
        },
        {
            id: id('20000000', 2),
            name: 'Bảo tàng Dân tộc học Việt Nam',
            slug: 'bao-tang-dan-toc-hoc-viet-nam',
            description:
                'Bảo tàng giới thiệu văn hóa các cộng đồng dân tộc Việt Nam thông qua trưng bày, nghiên cứu, hoạt động giáo dục và trải nghiệm.',
            address: 'Đường Nguyễn Văn Huyên, Nghĩa Đô, Hà Nội',
            websiteUrl: 'https://vme.org.vn/',
            status: 'active',
        },
        {
            id: id('20000000', 3),
            name: 'Bảo tàng Mỹ thuật Việt Nam',
            slug: 'bao-tang-my-thuat-viet-nam',
            description: 'Bảo tàng lưu giữ, bảo quản, trưng bày và giới thiệu các tài liệu, hiện vật, tác phẩm mỹ thuật tiêu biểu của Việt Nam.',
            address: '66 Nguyễn Thái Học, Ba Đình, Hà Nội',
            websiteUrl: 'https://vnfam.vn/',
            status: 'active',
        },
        {
            id: id('20000000', 4),
            name: 'Bảo tàng Đà Nẵng',
            slug: 'bao-tang-da-nang',
            description: 'Không gian giới thiệu lịch sử, văn hóa và các bộ sưu tập của thành phố Đà Nẵng.',
            address: '31 Trần Phú, phường Hải Châu, Đà Nẵng',
            websiteUrl: 'https://www.baotangdanang.vn/',
            status: 'active',
        },
    ];
    await AppDataSource.getRepository(Museum).save(museums.map((x) => AppDataSource.getRepository(Museum).create(x)));
    const mediaRows = [
        {
            id: id('60000000', 1),
            museumId: museums[0].id,
            uploadedBy: users[1].id,
            originalName: 'la-ban-demo.jpg',
            storageKey: 'demo/la-ban-hang-hai.jpg',
            publicUrl: 'https://images.unsplash.com/photo-1508615070457-7baeba4003ab?auto=format&fit=crop&w=1400&q=85',
            mimeType: 'image/jpeg',
            mediaType: 'image',
            fileSize: '120000',
            status: 'ready',
        },
        {
            id: id('60000000', 2),
            museumId: museums[0].id,
            uploadedBy: users[1].id,
            originalName: 'ban-do-demo.jpg',
            storageKey: 'demo/manh-ban-do-tuyen-bien.jpg',
            publicUrl: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1400&q=85',
            mimeType: 'image/jpeg',
            mediaType: 'image',
            fileSize: '120000',
            status: 'ready',
        },
        {
            id: id('60000000', 3),
            museumId: museums[0].id,
            uploadedBy: users[1].id,
            originalName: 'thuyen-demo.jpg',
            storageKey: 'demo/mo-hinh-thuyen-buom.jpg',
            publicUrl: 'https://images.unsplash.com/photo-1500534623283-312aade485b7?auto=format&fit=crop&w=1400&q=85',
            mimeType: 'image/jpeg',
            mediaType: 'image',
            fileSize: '120000',
            status: 'ready',
        },
        {
            id: id('60000000', 4),
            museumId: museums[1].id,
            uploadedBy: users[3].id,
            originalName: 'thung-chai-demo.jpg',
            storageKey: 'demo/mo-hinh-thung-chai.jpg',
            publicUrl: 'https://images.unsplash.com/photo-1500375592092-40eb2168fd21?auto=format&fit=crop&w=1400&q=85',
            mimeType: 'image/jpeg',
            mediaType: 'image',
            fileSize: '120000',
            status: 'ready',
        },
    ];
    await AppDataSource.getRepository(MediaAsset).save(mediaRows.map((x) => AppDataSource.getRepository(MediaAsset).create(x)));
    await AppDataSource.getRepository(Museum).update(museums[0].id, { coverMediaId: mediaRows[0].id });
    await AppDataSource.getRepository(Museum).update(museums[1].id, { coverMediaId: mediaRows[3].id });
    const memberships = [
        { id: id('c0000000', 1), museumId: museums[0].id, userId: users[1].id, role: 'editor', status: 'active' },
        { id: id('c0000000', 2), museumId: museums[0].id, userId: users[2].id, role: 'reviewer', status: 'active' },
        { id: id('c0000000', 3), museumId: museums[1].id, userId: users[3].id, role: 'museum_admin', status: 'active' },
    ];
    await AppDataSource.getRepository(MuseumMembership).save(memberships.map((x) => AppDataSource.getRepository(MuseumMembership).create(x)));
    const collections = [
        {
            id: id('30000000', 1),
            museumId: museums[0].id,
            title: 'Hải trình và giao thương',
            slug: 'hai-trinh-giao-thuong',
            description: 'Collection demo về bản đồ và công cụ hàng hải.',
            status: 'archived',
            publishedAt: null,
        },
        {
            id: id('30000000', 3),
            museumId: museums[1].id,
            title: 'Nghề thuyền truyền thống',
            slug: 'nghe-thuyen-truyen-thong',
            description: 'Collection demo về mô hình thuyền.',
            status: 'archived',
            publishedAt: null,
        },
    ];
    await AppDataSource.getRepository(Collection).save(collections.map((x) => AppDataSource.getRepository(Collection).create(x)));
    const artifacts = [
        {
            id: id('40000000', 1),
            museumId: museums[0].id,
            accessionNumber: 'DEMO-SHVN-001',
            title: 'La bàn hàng hải kiểu cổ',
            slug: 'la-ban-hang-hai',
            summary: 'Dụng cụ định hướng mô phỏng.',
            description: 'Bản ghi hiện vật giả lập để kiểm thử giao diện và quan hệ dữ liệu. Không đại diện cho hiện vật có hồ sơ kiểm kê thật.',
            historicalPeriod: 'Mô phỏng',
            dateDisplay: 'Bản dựng demo',
            material: 'Đồng giả cổ, gỗ, kính',
            dimensions: '18 × 18 × 7 cm (demo)',
            originLocation: 'Bộ sưu tập minh họa',
            provenance: 'Dữ liệu giả lập; không có provenance lịch sử.',
            category: 'Công cụ hàng hải',
            status: 'archived',
            publishedAt: null,
            createdBy: users[1].id,
            updatedBy: users[1].id,
        },
        {
            id: id('40000000', 2),
            museumId: museums[0].id,
            accessionNumber: 'DEMO-SHVN-002',
            title: 'Mảnh bản đồ tuyến biển',
            slug: 'manh-ban-do-tuyen-bien',
            summary: 'Đồ họa minh họa tuyến giao thương.',
            description: 'Bản ghi và đồ họa giả lập; không phải bản đồ cổ hoặc chứng cứ chủ quyền, ranh giới pháp lý.',
            historicalPeriod: 'Tư liệu diễn giải',
            dateDisplay: 'Bản dựng demo',
            material: 'Giấy, mực in',
            dimensions: '42 × 30 cm (demo)',
            originLocation: 'Phòng trưng bày số',
            provenance: 'Dữ liệu giả lập, cần thay bằng tư liệu đã xác minh.',
            category: 'Bản đồ và tư liệu',
            status: 'archived',
            publishedAt: null,
            createdBy: users[1].id,
            updatedBy: users[1].id,
        },
        {
            id: id('40000000', 5),
            museumId: museums[1].id,
            accessionNumber: 'DEMO-VCB-001',
            title: 'Mô hình thúng chai',
            slug: 'mo-hinh-thung-chai',
            summary: 'Mô hình phương tiện nhỏ ven biển.',
            description: 'Mô hình giả lập phục vụ demo, không phải hồ sơ sưu tầm.',
            historicalPeriod: 'Diễn giải văn hóa',
            dateDisplay: 'Mô hình đương đại',
            material: 'Tre đan mô phỏng',
            dimensions: '32 cm (demo)',
            originLocation: 'Bộ sưu tập demo',
            provenance: 'Hiện vật và dữ liệu giả lập.',
            category: 'Đời sống ven biển',
            status: 'archived',
            publishedAt: null,
            createdBy: users[3].id,
            updatedBy: users[3].id,
        },
    ];
    await AppDataSource.getRepository(Artifact).save(artifacts.map((x) => AppDataSource.getRepository(Artifact).create(x)));
    await AppDataSource.getRepository(CollectionArtifact).save(
        [
            { collectionId: collections[0].id, artifactId: artifacts[0].id, displayOrder: 1 },
            { collectionId: collections[0].id, artifactId: artifacts[1].id, displayOrder: 2 },
            { collectionId: collections[1].id, artifactId: artifacts[2].id, displayOrder: 1 },
        ].map((x) => AppDataSource.getRepository(CollectionArtifact).create(x)),
    );
    const exhibitions = [
        {
            id: id('50000000', 1),
            museumId: museums[0].id,
            title: 'Theo dấu hải trình',
            slug: 'theo-dau-hai-trinh',
            description: 'Triển lãm demo về định hướng và bản đồ hàng hải.',
            status: 'archived',
            publishedAt: null,
        },
        {
            id: id('50000000', 2),
            museumId: museums[1].id,
            title: 'Nhịp sống cửa biển',
            slug: 'nhip-song-cua-bien',
            description: 'Triển lãm demo về sinh kế ven biển.',
            status: 'archived',
            publishedAt: null,
        },
    ];
    await AppDataSource.getRepository(Exhibition).save(exhibitions.map((x) => AppDataSource.getRepository(Exhibition).create(x)));
    await AppDataSource.getRepository(ExhibitionArtifact).save(
        [
            {
                exhibitionId: exhibitions[0].id,
                artifactId: artifacts[0].id,
                displayOrder: 1,
                sectionTitle: 'Định hướng',
                curatorNote: 'Ghi chú demo; không phải nhận định lịch sử.',
            },
            {
                exhibitionId: exhibitions[0].id,
                artifactId: artifacts[1].id,
                displayOrder: 2,
                sectionTitle: 'Hải đồ',
                curatorNote: 'Đồ họa minh họa.',
            },
            {
                exhibitionId: exhibitions[1].id,
                artifactId: artifacts[2].id,
                displayOrder: 1,
                sectionTitle: 'Phương tiện',
                curatorNote: 'Mô hình demo.',
            },
        ].map((x) => AppDataSource.getRepository(ExhibitionArtifact).create(x)),
    );
    await AppDataSource.getRepository(ArtifactMedia).save(
        artifacts.map((a, i) =>
            AppDataSource.getRepository(ArtifactMedia).create({
                artifactId: a.id,
                mediaAssetId: mediaRows[i === 2 ? 3 : i].id,
                role: 'cover',
                displayOrder: 0,
                altText: `Ảnh demo: ${a.title}`,
            }),
        ),
    );
    const tour = await AppDataSource.getRepository(VirtualTour).save(
        AppDataSource.getRepository(VirtualTour).create({
            id: id('70000000', 1),
            museumId: museums[0].id,
            title: 'Không gian hải trình',
            slug: 'khong-gian-hai-trinh',
            description: 'Tour giả lập dùng ảnh phong cảnh demo, không phải ảnh panorama của một bảo tàng thật.',
            coverMediaId: mediaRows[0].id,
            status: 'archived',
            publishedAt: null,
            createdBy: users[1].id,
        }),
    );
    const scenes = await AppDataSource.getRepository(TourScene).save(
        [
            {
                id: id('80000000', 1),
                tourId: tour.id,
                title: 'Sảnh đón tiếp',
                description: 'Scene demo đầu tiên.',
                panoramaMediaId: mediaRows[0].id,
                thumbnailMediaId: mediaRows[0].id,
                displayOrder: 1,
                isStartScene: true,
            },
            {
                id: id('80000000', 2),
                tourId: tour.id,
                title: 'Góc công cụ hàng hải',
                description: 'Scene demo thứ hai.',
                panoramaMediaId: mediaRows[1].id,
                thumbnailMediaId: mediaRows[1].id,
                displayOrder: 2,
                isStartScene: false,
            },
        ].map((x) => AppDataSource.getRepository(TourScene).create(x)),
    );
    await AppDataSource.getRepository(TourHotspot).save(
        [
            {
                id: id('90000000', 1),
                sceneId: scenes[0].id,
                type: 'scene',
                label: 'Đến góc công cụ',
                pitch: 0,
                yaw: 35,
                targetSceneId: scenes[1].id,
                displayOrder: 1,
            },
            {
                id: id('90000000', 2),
                sceneId: scenes[1].id,
                type: 'artifact',
                label: 'Xem la bàn',
                pitch: 4,
                yaw: -18,
                targetArtifactId: artifacts[0].id,
                displayOrder: 1,
            },
        ].map((x) => AppDataSource.getRepository(TourHotspot).create(x)),
    );
    await AppDataSource.getRepository(Narration).save(
        AppDataSource.getRepository(Narration).create({
            id: id('a0000000', 1),
            museumId: museums[0].id,
            artifactId: artifacts[0].id,
            title: 'Transcript demo',
            textContent: 'Transcript giả lập dùng để kiểm thử nội dung audio guide. Chưa có audio được tạo bởi TTS provider.',
            language: 'vi-VN',
            status: 'draft',
            createdBy: users[1].id,
        }),
    );
    await AppDataSource.getRepository(ContentSource).save(
        artifacts.map((a, i) =>
            AppDataSource.getRepository(ContentSource).create({
                id: id('b0000000', i + 1),
                artifactId: a.id,
                title: 'Nguồn demo — không phải tài liệu tham khảo',
                creator: 'Digital Museum Demo',
                publisher: 'Digital Museum Demo',
                sourceType: 'other',
                referenceNote: 'Bản ghi nguồn giả lập. Không phải sách, hồ sơ lưu trữ, tài liệu lịch sử hoặc bằng chứng xác thực.',
            }),
        ),
    );
    await AppDataSource.getRepository(Favorite).save(
        [
            { userId: users[0].id, artifactId: artifacts[0].id },
            { userId: users[0].id, artifactId: artifacts[2].id },
        ].map((x) => AppDataSource.getRepository(Favorite).create(x)),
    );
    console.log('Demo seed inserted. Demo password for all seeded users: DemoPass123!');
    await AppDataSource.destroy();
}
seed().catch(async (error) => {
    console.error(error);
    if (AppDataSource.isInitialized) await AppDataSource.destroy();
    process.exit(1);
});
