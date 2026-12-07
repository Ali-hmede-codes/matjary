import {
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  QueryFailedError,
  In,
  IsNull,
  Repository,
  type EntityManager,
} from 'typeorm';
import {
  Product,
  Store,
  StoreCategory,
  User,
  assertMediaAttachment,
  assertQuota,
  assertSubscriptionActive,
  effectiveLimits,
  ownerWhere,
  publicWhere,
  publicVisibilitySql,
  PUBLIC_PRODUCT_STATUSES,
  storeAccessBySlug,
} from '@app/database';
import {
  CategoryListResponseDto,
  CategoryResponseDto,
  CreateCategoryDto,
  UpdateCategoryDto,
} from './dto/category.dto';

/**
 * Exchange two places in an ordered category list. The owner's rule is a swap,
 * not a shift: setting a category to position 0 gives the category already at 0
 * the other one's old number, and leaves every other number alone.
 */
export function swapCategoryPositions<T>(
  ordered: T[],
  from: number,
  to: number,
): void {
  if (
    from === to ||
    from < 0 ||
    to < 0 ||
    from >= ordered.length ||
    to >= ordered.length
  )
    return;
  const moved = ordered[from]!;
  ordered[from] = ordered[to]!;
  ordered[to] = moved;
}

@Injectable()
export class CategoriesService {
  constructor(
    @InjectRepository(Store)
    private readonly stores: Repository<Store>,
    @InjectRepository(StoreCategory)
    private readonly categories: Repository<StoreCategory>,
    @InjectRepository(Product)
    private readonly products: Repository<Product>,
  ) {}

  private sanitize(error: unknown): never {
    if (error instanceof HttpException) throw error;
    if (error instanceof QueryFailedError) {
      const code = (
        error as QueryFailedError & { driverError?: { code?: string } }
      ).driverError?.code;
      if (code === 'ER_DUP_ENTRY')
        throw new ConflictException('A category with this name already exists');
      if (code === 'ER_ROW_IS_REFERENCED_2')
        throw new ConflictException(
          'Move or delete this category’s products first',
        );
    }
    throw new ServiceUnavailableException(
      'Category storage is temporarily unavailable',
    );
  }

  private async publicStore(slug: string): Promise<Store> {
    const store = await this.stores.findOneBy({
      slug,
      ...publicWhere('store'),
    });
    if (!store) throw new NotFoundException('Store not found');
    return store;
  }

  private async ownedStore(
    manager: EntityManager,
    slug: string,
    userId: string,
  ): Promise<Store> {
    const store = await manager.findOne(Store, {
      where: { slug, ownerId: userId, ...ownerWhere('store') },
    });
    if (!store) throw new NotFoundException('Store not found');
    return store;
  }

  private async lockOwner(
    manager: EntityManager,
    userId: string,
  ): Promise<void> {
    const owner = await manager.findOne(User, {
      where: { id: userId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!owner || owner.suspendedAt)
      throw new NotFoundException('Store not found');
  }

  /**
   * Owner positions decide the menu. Rows saved before positions existed can
   * share one, so creation order keeps those ties in the order the owner added
   * them instead of leaving them to a database collation.
   */
  private categoryOrder() {
    return {
      sortOrder: 'ASC' as const,
      createdAt: 'ASC' as const,
      name: 'ASC' as const,
      id: 'ASC' as const,
    };
  }

  async listPublic(slug: string): Promise<CategoryListResponseDto> {
    try {
      const store = await this.publicStore(slug);
      // Public item counts let the storefront render a category index without
      // downloading every product of the shop first.
      const [items, counts, uncategorized] = await Promise.all([
        this.categories.find({
          where: { storeId: store.id },
          order: this.categoryOrder(),
        }),
        this.productCounts(store.id, true),
        this.products.count({
          where: {
            storeId: store.id,
            categoryId: IsNull(),
            status: In([...PUBLIC_PRODUCT_STATUSES]),
            ...publicWhere('product'),
          },
        }),
      ]);
      return {
        items: items.map((category) =>
          CategoryResponseDto.fromEntity(category, counts[category.id] ?? 0),
        ),
        total: items.length,
        uncategorized,
      };
    } catch (error) {
      this.sanitize(error);
    }
  }

  async listOwned(
    slug: string,
    userId: string,
  ): Promise<CategoryListResponseDto> {
    try {
      // Reading the section list is part of authoring a product, so the shop
      // team shares it. Renaming and deleting stay with the owner.
      const access = await storeAccessBySlug(this.stores.manager, userId, slug);
      if (!access) throw new NotFoundException('Store not found');
      const store = access.store;
      const [items, counts, limits] = await Promise.all([
        this.categories.find({
          where: { storeId: store.id },
          order: this.categoryOrder(),
        }),
        this.productCounts(store.id),
        effectiveLimits(this.stores.manager, access.ownerId),
      ]);
      return {
        items: items.map((category) =>
          CategoryResponseDto.fromEntity(category, counts[category.id] ?? 0),
        ),
        total: items.length,
        limit: limits.maxCategories ?? null,
      };
    } catch (error) {
      this.sanitize(error);
    }
  }

  async create(
    dto: CreateCategoryDto,
    slug: string,
    userId: string,
  ): Promise<CategoryResponseDto> {
    try {
      const saved = await this.categories.manager.transaction(
        async (manager) => {
          await this.lockOwner(manager, userId);
          await assertSubscriptionActive(manager, userId);
          const store = await this.ownedStore(manager, slug, userId);
          const limits = await effectiveLimits(manager, userId);
          // The quota covers every owned shop, including shops in Trash, so
          // restoring a shop can never exceed the plan it was created under.
          const count = await manager.count(StoreCategory, {
            where: { store: { ownerId: userId } },
          });
          assertQuota(count, limits.maxCategories, 'Category');
          const name = dto.name.trim();
          if (!name) throw new BadRequestException('Category name is required');
          const duplicate = await manager.findOneBy(StoreCategory, {
            storeId: store.id,
            name,
          });
          if (duplicate)
            throw new ConflictException(
              'A category with this name already exists',
            );
          const last = await manager.findOne(StoreCategory, {
            where: { storeId: store.id },
            order: { sortOrder: 'DESC', createdAt: 'DESC' },
          });
          // The picture must be a READY variant the worker produced for this
          // shop; a client-supplied key from another shop is refused.
          await assertMediaAttachment(
            manager,
            userId,
            'category_image',
            store.id,
            [dto.imageKey],
          );
          return manager.save(
            manager.create(StoreCategory, {
              storeId: store.id,
              name,
              sortOrder: dto.sortOrder ?? (last ? last.sortOrder + 1 : 0),
              imageKey: dto.imageKey ?? null,
              imageUrl: dto.imageUrl ?? null,
            }),
          );
        },
      );
      return CategoryResponseDto.fromEntity(saved, 0);
    } catch (error) {
      this.sanitize(error);
    }
  }

  async update(
    categoryId: string,
    dto: UpdateCategoryDto,
    slug: string,
    userId: string,
  ): Promise<CategoryResponseDto> {
    try {
      const saved = await this.categories.manager.transaction(
        async (manager) => {
          await this.lockOwner(manager, userId);
          await assertSubscriptionActive(manager, userId);
          const store = await this.ownedStore(manager, slug, userId);
          const category = await manager.findOneBy(StoreCategory, {
            id: categoryId,
            storeId: store.id,
          });
          if (!category) throw new NotFoundException('Category not found');
          if (dto.name !== undefined) {
            const name = dto.name.trim();
            if (!name)
              throw new BadRequestException('Category name is required');
            const duplicate = await manager.findOne(StoreCategory, {
              where: { storeId: store.id, name },
            });
            if (duplicate && duplicate.id !== category.id)
              throw new ConflictException(
                'A category with this name already exists',
              );
            category.name = name;
          }
          if (dto.sortOrder !== undefined) category.sortOrder = dto.sortOrder;
          // `undefined` leaves a picture alone; null (or a trimmed empty
          // string, already normalised by the DTO) removes it. An uploaded key
          // must be a READY image the worker made for this shop.
          if (dto.imageKey !== undefined) {
            await assertMediaAttachment(
              manager,
              userId,
              'category_image',
              store.id,
              [dto.imageKey],
            );
            category.imageKey = dto.imageKey;
          }
          if (dto.imageUrl !== undefined) category.imageUrl = dto.imageUrl;
          return manager.save(category);
        },
      );
      return CategoryResponseDto.fromEntity(saved);
    } catch (error) {
      this.sanitize(error);
    }
  }

  /**
   * Put one category at a zero-based position in the menu. Setting position 0
   * exchanges it with the category already there, so the rest of the owner's
   * arrangement keeps its numbers. The list is renumbered 0..n-1 afterwards, so
   * the numbers shown to the owner always match the menu order.
   */
  async move(
    categoryId: string,
    position: number,
    slug: string,
    userId: string,
  ): Promise<CategoryListResponseDto> {
    try {
      const ordered = await this.categories.manager.transaction(
        async (manager) => {
          await this.lockOwner(manager, userId);
          await assertSubscriptionActive(manager, userId);
          const store = await this.ownedStore(manager, slug, userId);
          const categories = await manager.find(StoreCategory, {
            where: { storeId: store.id },
            order: this.categoryOrder(),
          });
          const from = categories.findIndex(
            (category) => category.id === categoryId,
          );
          if (from === -1) throw new NotFoundException('Category not found');
          // A number past the end means "last", never an invented gap.
          const to = Math.min(position, categories.length - 1);
          if (from === to) return categories;
          swapCategoryPositions(categories, from, to);
          const changed = categories.filter(
            (category, index) => category.sortOrder !== index,
          );
          categories.forEach((category, index) => {
            category.sortOrder = index;
          });
          if (changed.length) await manager.save(changed);
          return categories;
        },
      );
      return {
        items: ordered.map((category) =>
          CategoryResponseDto.fromEntity(category),
        ),
        total: ordered.length,
      };
    } catch (error) {
      this.sanitize(error);
    }
  }

  async remove(
    categoryId: string,
    slug: string,
    userId: string,
  ): Promise<void> {
    try {
      await this.categories.manager.transaction(async (manager) => {
        await this.lockOwner(manager, userId);
        const store = await this.ownedStore(manager, slug, userId);
        const category = await manager.findOneBy(StoreCategory, {
          id: categoryId,
          storeId: store.id,
        });
        if (!category) throw new NotFoundException('Category not found');
        const used = await manager.count(Product, {
          where: { categoryId: category.id },
        });
        // Products are never silently recategorized; the owner decides first.
        if (used)
          throw new ConflictException(
            'Move or delete this category’s products first',
          );
        await manager.remove(category);
      });
    } catch (error) {
      this.sanitize(error);
    }
  }

  private async productCounts(
    storeId: string,
    publicOnly = false,
  ): Promise<Record<string, number>> {
    const query = this.products
      .createQueryBuilder('product')
      .select('product.categoryId', 'categoryId')
      .addSelect('COUNT(*)', 'count')
      .where('product.storeId = :storeId', { storeId })
      .andWhere('product.categoryId IS NOT NULL');
    if (publicOnly) {
      // Public counts must match the items the storefront lists, including
      // out-of-stock ones that remain visible but cannot be bought.
      query
        .andWhere('product.status IN (:...statuses)', {
          statuses: [...PUBLIC_PRODUCT_STATUSES],
        })
        .andWhere(publicVisibilitySql('product', 'product'));
    }
    const rows = await query
      .groupBy('product.categoryId')
      .getRawMany<{ categoryId: string; count: string }>();
    const counts: Record<string, number> = {};
    for (const row of rows) counts[row.categoryId] = parseInt(row.count, 10);
    return counts;
  }
}
