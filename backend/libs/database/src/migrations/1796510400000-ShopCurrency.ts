import type { MigrationInterface, QueryRunner } from 'typeorm';

// The shop's primary currency. New items start in it, and the storefront's
// "show the other currency" line (the historical show_prices_in_lbp toggle)
// converts USD to LBP or LBP to USD from each item's own currency. Existing
// product prices are never rewritten by this column: it is a shop preference,
// not a conversion of saved amounts.
export class ShopCurrency1796510400000 implements MigrationInterface {
  name = 'ShopCurrency1796510400000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      ALTER TABLE \`stores\`
        ADD COLUMN \`currency\` CHAR(3) NOT NULL DEFAULT 'USD' AFTER \`show_prices_in_lbp\`
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query('ALTER TABLE `stores` DROP COLUMN `currency`');
  }
}
