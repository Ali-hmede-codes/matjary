import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
  ServiceUnavailableException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, QueryFailedError, In } from 'typeorm';
import {
  Store,
  StoreCategory,
  Product,
  ProductStatus,
  ProductCategory,
  User,
  effectiveLimits,
  assertSubscriptionActive,
  assertQuota,
  contentSectionCaps,
  ownerContentState,
  SECTION_DISABLED_CODE,
  ownerWhere,
  publicWhere,
  publicVisibilitySql,
  PUBLIC_PRODUCT_STATUSES,
  isPublicProductStatus,
  lockOwnerContent,
  chooseContentSlug,
  assertMediaAttachment,
  normalizeProductOptions,
  PRODUCT_SLUG_TAKEN_CODE,
  assertStoreAccess,
  storeAccess,
  normalizeCompareAtPriceCents,
} from '@app/database';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import {
  ProductResponseDto,
  toProductResponseDto,
  ProductListResponseDto,
} from './dto/product-response.dto';
import { SeoService } from '../seo/seo.service';

@Injectable()
export class ProductsService {
  private readonly logger = new Logger(ProductsService.name);

  constructor(
    @InjectRepository(Store)
    private readonly stores: Repository<Store>,
    @InjectRepository(Product)
    private readonly products: Repository<Product>,
    private readonly seoService: SeoService,
  ) {}

  private sanitize(error: unknown): never {
    throw new ServiceUnavailableException(
      'Product storage is temporarily unavailable',
    );
  }

  async findAll(
    storeId: string | undefined,
    limit: number,
    offset: number,
    statuses?: readonly ProductStatus[],
    category?: ProductCategory,
    categoryId?: string,
  ): Promise<ProductListResponseDto> {
    try {
      const query = this.products
        .createQueryBuilder('product')
        .leftJoinAndSelect('product.categoryRef', 'category')
        .where(publicVisibilitySql('product', 'product'));
      if (storeId) query.andWhere('product.storeId = :storeId', { storeId });
      if (statuses?.length)
        query.andWhere('product.status IN (:...statuses)', {
          statuses: [...statuses],
        });
      if (category)
        query.andWhere('product.category = :category', { category });
      // Category pages filter on the owner-defined category row so only that
      // section is transferred, instead of the whole catalogue. "uncategorized"
      // keeps older products without a category reachable.
      if (categoryId)
        query.andWhere(
          categoryId === 'uncategorized'
            ? 'product.categoryId IS NULL'
            : 'product.categoryId = :categoryId',
          categoryId === 'uncategorized' ? {} : { categoryId },
        );

      // The menu reads in the owner's category order and every page must be a
      // prefix of it: each request carries the earliest sections first, so
      // loading another page never inserts a section above one already shown.
      // The product order stays inside a section. Uncategorised rows belong to
      // the closing "More items" group, so a null position sorts last; the
      // selected alias is what TypeORM needs to order joined rows by it.
      query
        .addSelect('(category.sortOrder IS NULL)', 'categoryIsNull')
        .orderBy('categoryIsNull', 'ASC')
        .addOrderBy('category.sortOrder', 'ASC')
        .addOrderBy('product.sortOrder', 'ASC')
        .addOrderBy('product.createdAt', 'DESC')
        .addOrderBy('product.id', 'ASC')
        .skip(offset)
        .take(limit);

      const [items, total] = await query.getManyAndCount();
      return {
        items: items.map((item) => toProductResponseDto(item)),
        total,
      };
    } catch (error) {
      this.sanitize(error);
    }
  }

  async findByStoreSlug(
    storeSlug: string,
    limit: number,
    offset: number,
    statuses?: readonly ProductStatus[],
    category?: ProductCategory,
    categoryId?: string,
  ): Promise<ProductListResponseDto> {
    try {
      const store = await this.stores.findOneBy({
        slug: storeSlug,
        ...publicWhere('store'),
      });
      if (!store) {
        throw new NotFoundException('Store not found');
      }

      return this.findAll(
        store.id,
        limit,
        offset,
        statuses,
        category,
        categoryId,
      );
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      this.sanitize(error);
    }
  }

  async findOneBySlug(
    slug: string,
    userId: string | undefined,
  ): Promise<ProductResponseDto> {
    try {
      const publicItem = {
        slug,
        status: In([...PUBLIC_PRODUCT_STATUSES]),
        ...publicWhere('product'),
      };
      const product = await this.products.findOne({
        where: userId
          ? [{ slug, ...ownerWhere('product') }, publicItem]
          : publicItem,
        relations: ['categoryRef'],
      });
      if (!product) {
        throw new NotFoundException('Product not found');
      }

      // Drafts and archived items are owner-only; out of stock stays public so
      // shoppers can still open it and see that it is unavailable.
      if (!isPublicProductStatus(product.status)) {
        const access = await storeAccess(
          this.products.manager,
          userId!,
          product.storeId,
        );
        if (!access) {
          throw new NotFoundException('Product not found');
        }
      }

      return toProductResponseDto(product);
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      this.sanitize(error);
    }
  }

  async create(
    dto: CreateProductDto,
    storeId: string,
    userId: string,
  ): Promise<ProductResponseDto> {
    try {
      const { saved, categoryName, ownerId } =
        await this.products.manager.transaction(async (manager) => {
          const store = await manager.findOneBy(Store, {
            id: storeId,
            ...ownerWhere('store'),
          });
          if (!store) {
            throw new NotFoundException('Store not found');
          }
          // A team member authors for the shop, so every quota, lock, and
          // stored row belongs to the shop owner's account.
          const ownerId = (await assertStoreAccess(manager, userId, storeId))
            .ownerId;
          await manager.findOneOrFail(User, {
            where: { id: ownerId },
            lock: { mode: 'pessimistic_write' },
          });
          // The owner lock serializes this write with a shop-currency change;
          // read the settled main currency again before stamping the new item.
          const lockedStore = await manager.findOneBy(Store, { id: storeId });
          if (lockedStore) store.currency = lockedStore.currency;
          await assertSubscriptionActive(manager, ownerId);
          if (!store.enableProductsSection) {
            throw new ConflictException({ code: SECTION_DISABLED_CODE });
          }

          // The post allowance joins the product allowance only while posts
          // are off in every shop; existing posts still count.
          const limits = await effectiveLimits(manager, ownerId);
          const sections = await ownerContentState(manager, ownerId);
          const caps = contentSectionCaps(
            limits,
            sections.usage,
            sections.availability,
          );
          assertQuota(sections.usage.products, caps.products, 'Product');

          const category = dto.categoryId
            ? await manager.findOneBy(StoreCategory, {
                id: dto.categoryId,
                storeId,
              })
            : null;
          if (dto.categoryId && !category)
            throw new BadRequestException('Category not found for this store');

          const slug = await chooseContentSlug(dto.name, dto.slug, (value) =>
            manager.getRepository(Product).findOneBy({ slug: value }),
          );
          const existing = await manager.findOneBy(Product, { slug });
          if (existing) {
            throw new ConflictException({
              code: PRODUCT_SLUG_TAKEN_CODE,
              message: 'A product with this slug already exists',
            });
          }

          if (dto.imageKeys?.length)
            throw new ConflictException(
              'Save the product before uploading its photos',
            );
          const product = manager.create(Product, {
            slug,
            name: dto.name,
            description: dto.description ?? null,
            priceCents: dto.priceCents.toString(),
            compareAtPriceCents: normalizeCompareAtPriceCents(
              dto.compareAtPriceCents,
              dto.priceCents,
            ),
            currency: store.currency || 'USD',
            category: dto.category ?? ProductCategory.OTHER,
            categoryId: category?.id ?? null,
            status: dto.status ?? ProductStatus.DRAFT,
            sku: dto.sku ?? null,
            stockQuantity: dto.stockQuantity ?? null,
            weightGrams: dto.weightGrams ?? null,
            imageKeys: dto.imageKeys ?? null,
            tags: dto.tags ?? null,
            options: normalizeProductOptions(dto.options),
            sortOrder: dto.sortOrder ?? 0,
            requiresShipping: dto.requiresShipping ?? true,
            storeId,
          });

          const saved = await manager.save(product);
          return {
            saved,
            store,
            ownerId,
            categoryName: category?.name ?? null,
          };
        });

      // Auto-generate SEO for the new product
      try {
        await this.seoService.autoGenerateOwnedSeo(
          'product',
          saved.id,
          ownerId,
        );
      } catch (error) {
        // SEO generation failure shouldn't break product creation
        this.logger.warn('Failed to auto-generate product SEO:', error);
      }

      return toProductResponseDto(saved, categoryName);
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof NotFoundException ||
        error instanceof ForbiddenException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      if (
        error instanceof QueryFailedError &&
        (error as any).driverError?.code === 'ER_DUP_ENTRY'
      ) {
        throw new ConflictException({
          code: PRODUCT_SLUG_TAKEN_CODE,
          message: 'A product with this slug already exists',
        });
      }
      this.sanitize(error);
    }
  }

  async update(
    slug: string,
    dto: UpdateProductDto,
    userId: string,
  ): Promise<ProductResponseDto> {
    try {
      const product = await this.products.findOneBy({
        slug,
        ...ownerWhere('product'),
      });
      if (!product) {
        throw new NotFoundException('Product not found');
      }

      // Verify the signed-in account can author for this shop: its owner or an
      // invited team member.
      const access = await assertStoreAccess(
        this.products.manager,
        userId,
        product.storeId,
      );
      const ownerId = access.ownerId;

      await assertMediaAttachment(
        this.products.manager,
        ownerId,
        'product_image',
        product.id,
        dto.imageKeys ?? [],
        product.imageKeys ?? [],
      );
      if (dto.slug !== undefined && dto.slug !== product.slug) {
        const taken = await this.products.findOneBy({ slug: dto.slug });
        if (taken && taken.id !== product.id) {
          throw new ConflictException({
            code: PRODUCT_SLUG_TAKEN_CODE,
            message: 'A product with this slug already exists',
          });
        }
        product.slug = dto.slug;
      }
      if (dto.name !== undefined) product.name = dto.name;
      if (dto.description !== undefined) product.description = dto.description;
      if (dto.priceCents !== undefined)
        product.priceCents = dto.priceCents.toString();
      // The old price is re-checked whenever it or the price moves: lowering the
      // price under an existing sale would otherwise advertise a fake discount.
      if (dto.compareAtPriceCents !== undefined) {
        product.compareAtPriceCents = normalizeCompareAtPriceCents(
          dto.compareAtPriceCents,
          dto.priceCents ?? product.priceCents,
        );
      } else if (dto.priceCents !== undefined && product.compareAtPriceCents) {
        product.compareAtPriceCents = normalizeCompareAtPriceCents(
          product.compareAtPriceCents,
          dto.priceCents,
        );
      }
      // The shop's main currency is authoritative. New rows start in it, and
      // editing an older row saved under another currency brings it in line.
      // The currency is read again under the write lock below so a concurrent
      // shop-currency change can never leave this row mislabeled.
      if (dto.category !== undefined) product.category = dto.category;
      if (dto.status !== undefined) product.status = dto.status;
      if (dto.sku !== undefined) product.sku = dto.sku;
      if (dto.stockQuantity !== undefined)
        product.stockQuantity = dto.stockQuantity;
      if (dto.weightGrams !== undefined) product.weightGrams = dto.weightGrams;
      if (dto.imageKeys !== undefined) product.imageKeys = dto.imageKeys;
      if (dto.tags !== undefined) product.tags = dto.tags;
      if (dto.options !== undefined)
        product.options = normalizeProductOptions(dto.options);
      if (dto.sortOrder !== undefined) product.sortOrder = dto.sortOrder;
      if (dto.requiresShipping !== undefined)
        product.requiresShipping = dto.requiresShipping;

      const { saved, categoryName } = await this.products.manager.transaction(
        async (manager) => {
          await lockOwnerContent(manager, 'product', product.id, ownerId);
          await assertSubscriptionActive(manager, ownerId);
          const store = await manager.findOneBy(Store, {
            id: product.storeId,
          });
          product.currency = store?.currency || product.currency;
          let categoryName: string | null = null;
          if (dto.categoryId === null) {
            product.categoryId = null;
          } else if (dto.categoryId !== undefined) {
            const category = await manager.findOneBy(StoreCategory, {
              id: dto.categoryId,
              storeId: product.storeId,
            });
            if (!category)
              throw new BadRequestException(
                'Category not found for this store',
              );
            product.categoryId = category.id;
            categoryName = category.name;
          } else if (product.categoryId) {
            categoryName =
              (
                await manager.findOneBy(StoreCategory, {
                  id: product.categoryId,
                  storeId: product.storeId,
                })
              )?.name ?? null;
          }
          return { saved: await manager.save(product), categoryName };
        },
      );

      // Auto-regenerate SEO if content changed and notify IndexNow
      try {
        await this.seoService.autoGenerateOwnedSeo(
          'product',
          saved.id,
          ownerId,
        );
        await this.seoService.notifyIndexNowOnChange('product', saved);
      } catch (error) {
        // SEO generation failure shouldn't break product update
        this.logger.warn('Failed to auto-generate product SEO:', error);
      }

      return toProductResponseDto(saved, categoryName);
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ForbiddenException ||
        error instanceof ConflictException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      if (
        error instanceof QueryFailedError &&
        (error as any).driverError?.code === 'ER_DUP_ENTRY'
      ) {
        throw new ConflictException({
          code: PRODUCT_SLUG_TAKEN_CODE,
          message: 'A product with this slug already exists',
        });
      }
      this.sanitize(error);
    }
  }

  async remove(slug: string, userId: string): Promise<void> {
    try {
      const product = await this.products.findOneBy({
        slug,
        ...ownerWhere('product'),
      });
      if (!product) {
        throw new NotFoundException('Product not found');
      }

      // Verify the signed-in account can author for this shop: its owner or an
      // invited team member.
      const ownerId = (
        await assertStoreAccess(this.products.manager, userId, product.storeId)
      ).ownerId;

      await this.products.manager.transaction(async (manager) => {
        await lockOwnerContent(manager, 'product', product.id, ownerId);
        await manager.remove(product);
      });
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ForbiddenException
      ) {
        throw error;
      }
      this.sanitize(error);
    }
  }

  async getStoreProducts(
    storeId: string,
    userId: string,
  ): Promise<ProductResponseDto[]> {
    try {
      // Members list the same catalogue as the owner so the panel works the
      // same for everyone with access.
      await assertStoreAccess(this.stores.manager, userId, storeId);

      const products = await this.products.find({
        where: { storeId, ...ownerWhere('product') },
        relations: ['categoryRef'],
        order: { sortOrder: 'ASC', createdAt: 'DESC' },
      });

      return products.map((product) => toProductResponseDto(product));
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ForbiddenException
      ) {
        throw error;
      }
      this.sanitize(error);
    }
  }
}
