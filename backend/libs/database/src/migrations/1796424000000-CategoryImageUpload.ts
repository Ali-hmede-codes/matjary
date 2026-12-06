import type { MigrationInterface, QueryRunner } from 'typeorm';

// Category pictures move from a pasted URL to an upload: the owner picks a file,
// the worker encodes it, and the row keeps the processed variant key. Existing
// `image_url` rows stay readable, so no storefront loses its card image.
//
// The uploaded bytes are a shop-scoped media asset (`category_image`), so the
// media parent check must accept the new purpose or every insert fails with
// ER_CHECK_CONSTRAINT_VIOLATED (surfaced as a 503).
export class CategoryImageUpload1796424000000 implements MigrationInterface {
  name = 'CategoryImageUpload1796424000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      ALTER TABLE \`store_categories\`
        ADD COLUMN \`image_key\` VARCHAR(512) COLLATE utf8mb4_bin NULL
        COMMENT 'Processed media variant key of the uploaded card picture'
        AFTER \`image_url\`
    `);
    // Separate statements: MySQL DDL is non-transactional and drops first.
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
  }

  async down(runner: QueryRunner): Promise<void> {
    // Never strand real uploaded pictures behind a constraint that rejects them.
    const rows = (await runner.query(
      "SELECT COUNT(*) AS count FROM media_assets WHERE purpose = 'category_image'",
    )) as Array<{ count: string | number }>;
    if (Number(rows[0]?.count ?? 0) > 0)
      throw new Error(
        'Remove uploaded category pictures before reverting this migration',
      );
    await runner.query(
      'ALTER TABLE `media_assets` DROP CHECK `chk_media_parent`',
    );
    await runner.query(`
      ALTER TABLE \`media_assets\`
        ADD CONSTRAINT \`chk_media_parent\` CHECK (
          (purpose = 'post' AND showcase_id IS NOT NULL AND store_id IS NULL AND product_id IS NULL) OR
          (purpose IN ('store_logo', 'store_banner') AND store_id IS NOT NULL AND showcase_id IS NULL AND product_id IS NULL AND kind = 'image') OR
          (purpose = 'product_image' AND product_id IS NOT NULL AND showcase_id IS NULL AND store_id IS NULL AND kind = 'image') OR
          (purpose = 'store_story' AND store_id IS NOT NULL AND showcase_id IS NULL AND product_id IS NULL)
        )
    `);
    await runner.query(
      'ALTER TABLE `store_categories` DROP COLUMN `image_key`',
    );
  }
}
