import 'reflect-metadata';
import { AppDataSource } from './data-source';
import { Artifact, Collection, CollectionArtifact, ContentSource, Exhibition, ExhibitionArtifact, Museum, Narration, User } from '../entities';

/** Idempotent content import based only on the cited Vietnam National Museum of History article.
 * No accession number, dimensions, exact individual dating, image rights, panorama or 3D model are invented.
 */
async function seedDongSonDrum() {
    await AppDataSource.initialize();
    try {
        const museums = AppDataSource.getRepository(Museum);
        const museum = await museums.findOne({ where: { slug: 'bao-tang-lich-su-quoc-gia', status: 'active' } });
        if (!museum) throw new Error('Museum not found. Run the base seed first.');
        const editor = await AppDataSource.getRepository(User).findOne({ where: { email: 'editor@seaheritage.test' } });
        if (!editor) throw new Error('Seed editor not found. Run the base seed first.');

        const artifactRepo = AppDataSource.getRepository(Artifact);
        const artifactInput = {
            museumId: museum.id,
            accessionNumber: null,
            title: 'Trống đồng Đông Sơn',
            slug: 'trong-dong-dong-son',
            summary:
                'Hồ sơ giới thiệu trống đồng Đông Sơn dựa trên bài nghiên cứu/giới thiệu của Bảo tàng Lịch sử Quốc gia. Bài viết minh họa các hiện vật Ngọc Lũ và Hoàng Hạ.',
            description: [
                'Trống đồng phân bố tại nhiều khu vực Đông Nam Á. Bài viết của Bảo tàng Lịch sử Quốc gia trình bày các nhóm trống đồng và những cách phân loại được giới nghiên cứu sử dụng.',
                'Bài viết giới thiệu cách phân loại của F. Heger (1902) thành bốn loại chính và các dạng trung gian. Theo nội dung nguồn, trống loại I có ba phần tang, thân và chân phân biệt rõ; các ví dụ tiêu biểu được nêu là trống Ngọc Lũ và Hoàng Hạ.',
                'Nguồn cho biết trống loại I Heger có niên đại khoảng thế kỷ V trước Công nguyên đến thế kỷ I–III sau Công nguyên. Đây là niên đại khái quát của loại hình, không phải kết luận định niên đại cho một cá thể trống cụ thể trong hồ sơ này.',
                'Bài viết cũng nhấn mạnh không phải mọi trống đồng tìm thấy tại Việt Nam đều thuộc văn hóa Đông Sơn. Việc xác định loại hình và bối cảnh cần dựa trên nghiên cứu khảo cổ học và hồ sơ của từng hiện vật.',
            ].join('\n\n'),
            historicalPeriod: 'Văn hóa Đông Sơn; loại I Heger được nguồn nêu có niên đại khái quát từ TK V TCN đến TK I–III SCN',
            dateDisplay: 'Chưa xác định niên đại cá thể từ nguồn được dẫn',
            material: 'Đồng (theo tên gọi loại hiện vật; cần đối chiếu hồ sơ kiểm kê cá thể)',
            dimensions: null,
            originLocation:
                'Bài viết đề cập các hiện vật Ngọc Lũ và Hoàng Hạ thuộc Bảo tàng Lịch sử Quốc gia; chưa gán địa điểm phát hiện cho hồ sơ chung này',
            provenance:
                'Hồ sơ số được biên soạn từ bài viết công khai của Bảo tàng Lịch sử Quốc gia. Chưa có mã kiểm kê, hồ sơ tiếp nhận, lịch sử sở hữu hoặc biên bản giám định cá thể được cung cấp; không tự suy diễn các trường này.',
            category: 'Khảo cổ học · Đồ đồng',
            status: 'published',
            publishedAt: new Date(),
            createdBy: editor.id,
            updatedBy: editor.id,
        };
        let artifact = await artifactRepo.findOne({ where: { museumId: museum.id, slug: artifactInput.slug } });
        if (artifact) Object.assign(artifact, artifactInput);
        else artifact = artifactRepo.create(artifactInput);
        artifact = await artifactRepo.save(artifact);

        const sourceRepo = AppDataSource.getRepository(ContentSource);
        let source = await sourceRepo.findOne({
            where: {
                artifactId: artifact.id,
                sourceUrl:
                    'https://baotanglichsu.vn/vi/Articles/3101/16677/trong-djong-djong-son-hien-vat-tieu-bieu-cua-van-minh-viet-nam-thoi-dung-nuoc.html',
            },
        });
        const sourceInput = {
            artifactId: artifact.id,
            title: 'Trống đồng Đông Sơn - hiện vật tiêu biểu của văn minh Việt Nam thời dựng nước',
            creator: 'Minh Vượng (sưu tầm & tổng hợp)',
            publisher: 'Bảo tàng Lịch sử Quốc gia',
            sourceUrl:
                'https://baotanglichsu.vn/vi/Articles/3101/16677/trong-djong-djong-son-hien-vat-tieu-bieu-cua-van-minh-viet-nam-thoi-dung-nuoc.html',
            publicationDate: '2014-07-30',
            accessedAt: new Date().toISOString().slice(0, 10),
            sourceType: 'website',
            referenceNote:
                'Nguồn giới thiệu cách phân loại trống đồng, loại I Heger, các ví dụ Ngọc Lũ/Hoàng Hạ và các tài liệu tham khảo được bài viết liệt kê. Nội dung được dẫn lại có chọn lọc; cần đối chiếu hồ sơ kiểm kê và nghiên cứu chuyên ngành trước khi gán cho một cá thể cụ thể.',
        };
        if (source) Object.assign(source, sourceInput);
        else source = sourceRepo.create(sourceInput);
        await sourceRepo.save(source);

        const collectionRepo = AppDataSource.getRepository(Collection);
        let collection = await collectionRepo.findOne({ where: { museumId: museum.id, slug: 'trong-dong-va-van-hoa-dong-son' } });
        const collectionInput = {
            museumId: museum.id,
            title: 'Trống đồng và văn hóa Đông Sơn',
            slug: 'trong-dong-va-van-hoa-dong-son',
            description: 'Tập hợp hồ sơ hiện vật và tư liệu nghiên cứu về trống đồng, phân loại Heger và bối cảnh văn hóa Đông Sơn.',
            status: 'published',
            publishedAt: new Date(),
            createdBy: editor.id,
        };
        if (collection) Object.assign(collection, collectionInput);
        else collection = collectionRepo.create(collectionInput);
        collection = await collectionRepo.save(collection);
        const collectionLinkRepo = AppDataSource.getRepository(CollectionArtifact);
        const existingCollectionLink = await collectionLinkRepo.findOne({ where: { collectionId: collection.id, artifactId: artifact.id } });
        if (!existingCollectionLink)
            await collectionLinkRepo.save(collectionLinkRepo.create({ collectionId: collection.id, artifactId: artifact.id, displayOrder: 1 }));

        const exhibitionRepo = AppDataSource.getRepository(Exhibition);
        let exhibition = await exhibitionRepo.findOne({ where: { museumId: museum.id, slug: 'trong-dong-dong-son-van-minh-thoi-dung-nuoc' } });
        const exhibitionInput = {
            museumId: museum.id,
            title: 'Trống đồng Đông Sơn – dấu ấn văn minh thời dựng nước',
            slug: 'trong-dong-dong-son-van-minh-thoi-dung-nuoc',
            description:
                'Triển lãm số giới thiệu tư liệu về trống đồng Đông Sơn, các loại hình Heger và những ví dụ Ngọc Lũ, Hoàng Hạ. Nội dung được giới hạn theo nguồn tham khảo đã dẫn.',
            status: 'published',
            publishedAt: new Date(),
            createdBy: editor.id,
        };
        if (exhibition) Object.assign(exhibition, exhibitionInput);
        else exhibition = exhibitionRepo.create(exhibitionInput);
        exhibition = await exhibitionRepo.save(exhibition);
        const exhibitionLinkRepo = AppDataSource.getRepository(ExhibitionArtifact);
        const existingExhibitionLink = await exhibitionLinkRepo.findOne({ where: { exhibitionId: exhibition.id, artifactId: artifact.id } });
        if (!existingExhibitionLink)
            await exhibitionLinkRepo.save(
                exhibitionLinkRepo.create({
                    exhibitionId: exhibition.id,
                    artifactId: artifact.id,
                    displayOrder: 1,
                    sectionTitle: 'Phân loại và bối cảnh',
                    curatorNote: 'Niên đại nêu trong bài là khái quát cho loại I Heger, không phải niên đại đã xác minh cho cá thể hiện vật.',
                }),
            );

        const narrationRepo = AppDataSource.getRepository(Narration);
        let narration = await narrationRepo.findOne({
            where: { museumId: museum.id, artifactId: artifact.id, title: 'Thuyết minh trống đồng Đông Sơn' },
        });
        const narrationInput = {
            museumId: museum.id,
            artifactId: artifact.id,
            sceneId: null,
            title: 'Thuyết minh trống đồng Đông Sơn',
            textContent:
                'Trống đồng là một trong những loại hình hiện vật kim khí tiêu biểu của khu vực Đông Nam Á. Bài viết của Bảo tàng Lịch sử Quốc gia giới thiệu cách phân loại trống đồng của nhà khảo cổ học F. Heger, công bố năm 1902. Theo cách phân loại này, loại I có ba phần tang, thân và chân phân biệt rõ; bài viết nêu trống Ngọc Lũ và Hoàng Hạ là những ví dụ tiêu biểu. Nguồn cũng nêu niên đại khái quát của loại I Heger từ khoảng thế kỷ thứ năm trước Công nguyên đến thế kỷ thứ nhất đến thứ ba sau Công nguyên. Đây là thông tin về loại hình, không thay thế việc xác định niên đại của từng hiện vật cụ thể. Để tìm hiểu sâu hơn, xin xem bài viết và các tài liệu tham khảo do Bảo tàng Lịch sử Quốc gia công bố.',
            language: 'vi-VN',
            status: 'ready',
            createdBy: editor.id,
        };
        if (narration) Object.assign(narration, narrationInput);
        else narration = narrationRepo.create(narrationInput);
        await narrationRepo.save(narration);

        console.log(
            JSON.stringify(
                {
                    museum: museum.name,
                    artifactId: artifact.id,
                    artifactSlug: artifact.slug,
                    collectionId: collection.id,
                    collectionSlug: collection.slug,
                    exhibitionId: exhibition.id,
                    exhibitionSlug: exhibition.slug,
                    narrationId: narration.id,
                    sourceUrl: sourceInput.sourceUrl,
                },
                null,
                2,
            ),
        );
    } finally {
        await AppDataSource.destroy();
    }
}
seedDongSonDrum().catch((error) => {
    console.error(error);
    process.exit(1);
});
