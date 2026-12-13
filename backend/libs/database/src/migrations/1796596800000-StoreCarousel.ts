import type { MigrationInterface, QueryRunner } from 'typeorm';

// A shop carousel is one to three shop-scoped images shown under the hero.
// The keys live in one JSON array on the store row, like the other shop
// attachments, and each image is a `store_carousel` media asset. The media
// parent check must accept the new purpose or every upload is rejected by the
// database with ER_CHECK_CONSTRAINT_VIOLATED.
export class StoreCarousel1796596800000 implements MigrationInterface {
  name = 'StoreCarousel1796596800000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      ALTER TABLE \`stores\`
        ADD COLUMN \`carousel_image_keys\` JSON NULL AFTER \`banner_key\`
    `);
    // Separate statements: MySQL DDL is non-transactional and drops first.
    await runner.query(
      'ALTER TABLE `media_assets` DROP CHECK `chk_media_parent`',
    );
    await runner.query(`
      ALTER TABLE \`media_assets\`
        ADD CONSTRAINT \`chk_media_parent\` CHECK (
          (purpose = 'post' AND showcase_id IS NOT NULL AND store_id IS NULL AND product_id IS NULL) OR
          (purpose IN ('store_logo', 'store_banner', 'store_carousel', 'category_image') AND store_id IS NOT NULL AND showcase_id IS NULL AND product_id IS NULL AND kind = 'image') OR
          (purpose = 'product_image' AND product_id IS NOT NULL AND showcase_id IS NULL AND store_id IS NULL AND kind = 'image') OR
          (purpose = 'store_story' AND store_id IS NOT NULL AND showcase_id IS NULL AND product_id IS NULL)
        )
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    const rows = (await runner.query(
      "SELECT COUNT(*) AS count FROM media_assets WHERE purpose = 'store_carousel'",
    )) as Array<{ count: string | number }>;
    if (Number(rows[0]?.count ?? 0) > 0)
      throw new Error('Remove carousel images before reverting this migration');
    await runner.query(
      'ALTER TABLE `media_assets` DROP CHECK `chk_media_parent`',
    );
    await runner.query(`
      ALTER TABLE \`media_assets\`
        ADD CONSTRAINT \`chk_media_parent\` CHECK (
          (purpose = 'post' AND showcase_id IS NOT NULL AND store_id IS NULL AND product_id IS NULL) OR
          (purpose IN ('store_logo', 'store_banner', 'category_image') AND store_id IS NOT NULL AND showcase_id IS NULL AND product_id IS NULL AND kind = 'image') OR
          (purpose = 'product_image' AND product_id IS NOT NULL AND showcase_id IS NULL AND store_id IS NULL AND kind = 'image') OR
          (purpose = 'store_story' AND store_id IS NOT NULL AND showcase_id IS NULL AND product_id IS NULL)
        )
    `);
    await runner.query(
      'ALTER TABLE `stores` DROP COLUMN `carousel_image_keys`',
    );
  }
}
