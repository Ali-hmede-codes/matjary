import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  PrimaryColumn,
  Relation,
  UpdateDateColumn,
} from 'typeorm';

import { AdminAuditLog, SystemErrorRecord } from './admin.entities';
import { WebsiteSettings } from './website-settings.entity';
import { VerificationSettings } from './verification-settings.entity';

import {
  StoreSeo,
  ProductSeo,
  ShowcaseSeo,
  SeoRedirect,
  SeoSettings,
} from './seo.entities';
import {
  MediaProcessingOutbox,
  EngagementFlushReceipt,
  type ProcessingLimits,
} from './durability.entities';
import { DEFAULT_BUSINESS_CATEGORY } from './business-categories';
import type {
  ProductOptionGroup,
  SelectedProductOption,
} from './product-options';

abstract class TimestampedEntity {
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 6 })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime', precision: 6 })
  updatedAt!: Date;
}

export enum UserRole {
  USER = 'user',
  ADMIN = 'admin',
}

// An administrator either oversees the whole platform or only the shops an
// owner-level administrator assigned in `admin_store_assignments`. Row-level
// assignments never widen access on their own: the scope column must say
// `stores`, so deleting every assignment can never silently grant global access.
export enum AdminScope {
  ALL = 'all',
  STORES = 'stores',
}

export enum ShowcaseStatus {
  DRAFT = 'draft',
  PUBLISHED = 'published',
  ARCHIVED = 'archived',
}

export enum MediaKind {
  IMAGE = 'image',
  VIDEO = 'video',
}

export enum MediaStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  READY = 'ready',
  FAILED = 'failed',
}

export enum StoreSubscriptionTier {
  FREE = 'free',
  BASIC = 'basic',
  PREMIUM = 'premium',
}

export enum SubscriptionStatus {
  ACTIVE = 'active',
  EXPIRED = 'expired',
  CANCELLED = 'cancelled',
  PENDING = 'pending',
}

export enum BillingCycle {
  MONTHLY = 'monthly',
  YEARLY = 'yearly',
  LIFETIME = 'lifetime',
}

export interface SubscriptionLimits {
  // Video limits
  maxVideoDurationSeconds?: number | null; // null = unlimited
  maxVideoSizeBytes?: number | null; // null = unlimited
  maxVideoQuality?: string | null; // e.g., '1080p', '720p', '480p'

  // Image limits
  maxImageCount?: number | null; // null = unlimited
  maxImageSizeBytes?: number | null; // null = unlimited
  maxImageWidth?: number | null; // null = unlimited
  maxImageHeight?: number | null; // null = unlimited

  // Post limits
  maxPostsPerMonth?: number | null; // legacy monthly quota; not enforced
  maxTotalPosts?: number | null; // max posts across the account; null = unlimited

  // Store limits
  maxShops?: number | null; // max shops across the account; null = unlimited

  // Product limits (for ecommerce)
  maxProducts?: number | null; // null = unlimited (for ecommerce shops)

  // Live stories a shop may have at once. Slots are per shop and free up as
  // soon as a story is deleted or its 24 hours end.
  maxStories?: number | null; // null = unlimited, 0 = no stories

  // Custom categories shared across every owned shop (menu or ecommerce).
  maxCategories?: number | null; // max categories across the account; null = unlimited

  // Storage limits
  maxStorageBytes?: number | null; // null = unlimited

  // Feature flags
  enableCart?: boolean;
  enableWhatsAppCheckout?: boolean;
  enableAnalytics?: boolean;
  enableCustomDomain?: boolean;
  enablePrioritySupport?: boolean;

  // Verification Badge limits
  maxVerificationBadges?: number | null; // null = unlimited, 0 = no badges allowed
  // Monthly add-on price for a badge beyond the bundled slots. Zero or null
  // falls back to the platform-wide price in verification_settings.
  verificationBadgePriceCents?: number | null;
}

// One owner-chosen layout override for a single menu section. Layout keys are
// code-owned strings (see frontend/src/lib/design.ts); the storefront ignores
// keys it no longer understands instead of breaking a shop page.
export interface DesignCategoryLayout {
  categoryId: string;
  layout: string;
}

export interface DesignSettings {
  // Visual system chosen in the owner's design studio. Every value is a small
  // code-owned key so a stale row still renders with sensible fallbacks.
  template?: string;
  palette?: string;
  // Owner-picked page colors. Each slot overrides the same color in the
  // palette; missing or malformed slots keep the palette value.
  customColors?: {
    surface?: string;
    ink?: string;
    accent?: string;
  } | null;
  typography?: string;
  shape?: string;
  density?: string;
  hero?: string;
  coverShape?: string;
  postsLayout?: string;
  catalogLayout?: string;
  accentLayout?: string;
  thirdLayout?: string;
  rhythm?: string;
  categoryLayouts?: DesignCategoryLayout[];
  // The shop's category directory: one card style plus the labels each card
  // shows. Code-owned keys keep a stale saved row renderable.
  categoryIndexStyle?: string;
  showCategoryImages?: boolean;
  showCategoryAction?: boolean;
  splitCategoryTitle?: boolean;
  showProductImages?: boolean;
  showProductDescriptions?: boolean;
  // Shop-wide promotion. The banner is public storefront content; when the
  // shop has a cart the same percentage is applied to cart totals and the
  // owner's WhatsApp order message. Stored product prices never change.
  // A sale is a whole-percent discount on the whole shop or on selected
  // categories. `offerCategoryIds` points at rows in store_categories, and the
  // optional end date is a calendar day (YYYY-MM-DD); after that day the sale
  // stops applying in the cart and disappears from the storefront. Stored
  // product prices never change.
  offerEnabled?: boolean;
  offerPercent?: number;
  offerTitle?: string;
  offerNote?: string;
  offerScope?: 'all' | 'categories';
  offerCategoryIds?: string[];
  offerEndsAt?: string;
  // Which coupon artwork the storefront paints for the sale.
  offerDesign?: string;

  // Legacy fields kept for rows saved by older builds; new writes use the
  // studio keys above.
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  backgroundColor?: string;
  textColor?: string;
  fontFamily?: string;
  borderRadius?: string;
  layout?: 'grid' | 'list' | 'masonry';
  customCss?: string;
}

export enum StoreType {
  ECOMMERCE = 'ecommerce',
  RESTAURANT_MENU = 'restaurant_menu',
}

export interface SocialMediaLinks {
  instagram?: string;
  facebook?: string;
  twitter?: string;
  tiktok?: string;
  youtube?: string;
  website?: string;
  whatsapp?: string;
  telegram?: string;
}

abstract class BaseEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 6 })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime', precision: 6 })
  updatedAt!: Date;
}

@Entity({ name: 'users', engine: 'InnoDB' })
@Index('uq_users_email', ['email'], { unique: true })
@Index('uq_users_google_subject', ['googleSubject'], { unique: true })
export class User extends BaseEntity {
  // Role changes use the audited admin operation, never a stale profile save.
  @Column({
    type: 'enum',
    enum: UserRole,
    default: UserRole.USER,
    update: false,
  })
  role: UserRole = UserRole.USER;

  // Scope changes use the same audited admin operation as role changes, so a
  // stale profile save can never widen or narrow an administrator's reach.
  @Column({
    name: 'admin_scope',
    type: 'enum',
    enum: AdminScope,
    default: AdminScope.ALL,
    update: false,
  })
  adminScope: AdminScope = AdminScope.ALL;

  @Column({
    name: 'suspended_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  suspendedAt!: Date | null;

  @Column({ name: 'session_version', type: 'int', unsigned: true, default: 0 })
  sessionVersion!: number;

  @Column({ type: 'varchar', length: 254 })
  email!: string;

  @Column({ name: 'display_name', type: 'varchar', length: 120 })
  displayName!: string;

  // Contact number recorded when an administrator assigns a plan manually.
  // Any country is accepted, so it is stored normalized as +<country><number>.
  @Column({ type: 'varchar', length: 20, nullable: true })
  phone!: string | null;

  // Google accounts have no local password. Preserve hashes for existing accounts.
  @Column({
    name: 'password_hash',
    type: 'varchar',
    length: 255,
    select: false,
    nullable: true,
  })
  passwordHash!: string | null;

  @Column({
    name: 'google_subject',
    type: 'varchar',
    length: 255,
    collation: 'utf8mb4_bin',
    nullable: true,
    select: false,
  })
  googleSubject!: string | null;

  @OneToMany(() => Showcase, (showcase) => showcase.owner)
  showcases!: Relation<Showcase[]>;

  @OneToMany(() => Store, (store) => store.owner)
  stores!: Relation<Store[]>;
}

@Entity({ name: 'showcases', engine: 'InnoDB' })
@Index('uq_showcases_slug', ['slug'], { unique: true })
@Index('idx_showcases_owner_created', ['ownerId', 'createdAt'])
@Index('idx_showcases_status_published', ['status', 'publishedAt'])
@Index('idx_showcases_store', ['storeId'])
@Index('idx_showcases_owner_status_created', ['ownerId', 'status', 'createdAt'])
@Index('idx_showcases_store_created', ['storeId', 'createdAt'])
@Index('idx_showcases_admin_archive', ['adminArchivedAt'])
export class Showcase extends BaseEntity {
  // Ordinary and worker saves must never overwrite a concurrent moderation action.
  @Column({
    name: 'admin_archived_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
    update: false,
  })
  adminArchivedAt!: Date | null;

  @Column({ name: 'owner_id', type: 'varchar', length: 36 })
  ownerId!: string;

  @Column({ name: 'store_id', type: 'varchar', length: 36, nullable: true })
  storeId!: string | null;

  @ManyToOne(() => User, (user) => user.showcases, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'owner_id',
    foreignKeyConstraintName: 'fk_showcases_owner',
  })
  owner!: Relation<User>;

  @ManyToOne(() => Store, (store) => store.posts, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'store_id',
    foreignKeyConstraintName: 'fk_showcases_store',
  })
  store!: Relation<Store | null>;

  @Column({ type: 'varchar', length: 191 })
  slug!: string;

  @Column({ type: 'varchar', length: 200 })
  title!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @Column({ type: 'enum', enum: ShowcaseStatus, default: ShowcaseStatus.DRAFT })
  status!: ShowcaseStatus;

  @Column({
    name: 'published_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  publishedAt!: Date | null;

  // A post may point shoppers at one own product or one of its categories, the
  // way a shoppable post does. The service enforces "one or the other".
  @Column({
    name: 'linked_product_id',
    type: 'varchar',
    length: 36,
    nullable: true,
  })
  linkedProductId!: string | null;

  @ManyToOne(() => Product, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'linked_product_id',
    foreignKeyConstraintName: 'fk_showcases_linked_product',
  })
  linkedProduct!: Relation<Product | null>;

  @Column({
    name: 'linked_category_id',
    type: 'varchar',
    length: 36,
    nullable: true,
  })
  linkedCategoryId!: string | null;

  @ManyToOne(() => StoreCategory, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'linked_category_id',
    foreignKeyConstraintName: 'fk_showcases_linked_category',
  })
  linkedCategory!: Relation<StoreCategory | null>;

  // Denormalized counters for performance (updated by worker/flusher)
  @Column({ name: 'media_count', type: 'int', unsigned: true, default: 0 })
  mediaCount!: number;

  @Column({ name: 'likes_count', type: 'int', unsigned: true, default: 0 })
  likesCount!: number;

  @Column({ name: 'views_count', type: 'int', unsigned: true, default: 0 })
  viewsCount!: number;

  @OneToMany(() => MediaAsset, (asset) => asset.showcase)
  mediaAssets!: Relation<MediaAsset[]>;
}

export enum StoreStatus {
  ACTIVE = 'active',
  OFFLINE = 'offline',
  ARCHIVED = 'archived',
  TRASHED = 'trashed',
  // Set by the subscription sweeper after the plan grace window ends. The shop
  // is hidden from shoppers and the owner only sees its renewal page; no owner
  // transition can produce or leave this value without an effective plan.
  LOCKED = 'locked',
}

// Where a locked shop's media bytes live. The archive is byte-exact (no
// re-encoding, no deletion) so renewal restores the original files; `none`
// also covers deployments without an archive volume configured.
export enum StoreMediaArchiveState {
  NONE = 'none',
  PENDING = 'pending',
  ARCHIVED = 'archived',
  RESTORING = 'restoring',
  FAILED = 'failed',
}

@Entity({ name: 'stores', engine: 'InnoDB' })
@Index('uq_stores_slug', ['slug'], { unique: true })
@Index('idx_stores_owner', ['ownerId'])
@Index('idx_stores_owner_status', ['ownerId', 'status'])
@Index('idx_stores_admin_archive', ['adminArchivedAt'])
@Index('idx_stores_location', ['latitude', 'longitude'])
@Index('idx_stores_city', ['city'])
@Index('idx_stores_country', ['country'])
@Index('idx_stores_verification_badge', ['hasVerificationBadge'])
@Index('idx_stores_verification_expiry', [
  'hasVerificationBadge',
  'verificationBadgeExpiresAt',
])
@Index('idx_stores_subscription_lock', ['subscriptionLockedAt'])
@Index('idx_stores_media_archive', ['mediaArchiveState'])
@Index('idx_stores_business_category', ['businessCategory'])
export class Store extends BaseEntity {
  // Only the locked lifecycle operation writes these; stale form saves cannot republish.
  @Column({
    type: 'enum',
    enum: StoreStatus,
    default: StoreStatus.ACTIVE,
    update: false,
  })
  status: StoreStatus = StoreStatus.ACTIVE;

  @Column({
    name: 'trashed_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
    update: false,
  })
  trashedAt: Date | null = null;

  // Ordinary and worker saves must never overwrite a concurrent moderation action.
  @Column({
    name: 'admin_archived_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
    update: false,
  })
  adminArchivedAt!: Date | null;

  @Column({ type: 'varchar', length: 200 })
  name!: string;

  @Column({ type: 'varchar', length: 191 })
  slug!: string;

  @Column({ name: 'owner_id', type: 'varchar', length: 36 })
  ownerId!: string;

  @ManyToOne(() => User, (user) => user.stores, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'owner_id',
    foreignKeyConstraintName: 'fk_stores_owner',
  })
  owner!: Relation<User>;

  // Branding fields
  @Column({ name: 'brand_color', type: 'varchar', length: 7, nullable: true })
  brandColor!: string | null; // Hex color like #FF5733

  @Column({ name: 'description', type: 'text', nullable: true })
  description!: string | null;

  @Column({
    name: 'social_media_links',
    type: 'json',
    nullable: true,
  })
  socialMediaLinks!: SocialMediaLinks | null;

  // Media references (storage keys for logo/banner images)
  @Column({ name: 'logo_key', type: 'varchar', length: 512, nullable: true })
  logoKey!: string | null;

  @Column({ name: 'banner_key', type: 'varchar', length: 512, nullable: true })
  bannerKey!: string | null;

  // One to three shop-scoped carousel pictures, in display order. Each key is
  // a processed variant of a `store_carousel` media asset; the store update
  // enforces the three-picture cap.
  @Column({ name: 'carousel_image_keys', type: 'json', nullable: true })
  carouselImageKeys!: string[] | null;

  @Column({
    name: 'subscription_tier',
    type: 'enum',
    enum: StoreSubscriptionTier,
    default: StoreSubscriptionTier.FREE,
  })
  subscriptionTier!: StoreSubscriptionTier;

  @Column({
    name: 'subscription_expires_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  subscriptionExpiresAt!: Date | null;

  @Column({
    name: 'store_type',
    type: 'enum',
    enum: StoreType,
    default: StoreType.ECOMMERCE,
  })
  storeType!: StoreType;

  // Public business taxonomy (restaurant, school, social media services, ...).
  // Validated against the code-owned catalog before every owner/admin write.
  @Column({
    name: 'business_category',
    type: 'varchar',
    length: 64,
    default: DEFAULT_BUSINESS_CATEGORY,
  })
  businessCategory!: string;

  @Column({ name: 'posts_count_this_month', type: 'int', default: 0 })
  postsCountThisMonth!: number;

  // Feature flags
  @Column({ name: 'enable_cart', type: 'boolean', default: true })
  enableCart!: boolean;

  @Column({ name: 'enable_whatsapp_checkout', type: 'boolean', default: true })
  enableWhatsAppCheckout!: boolean;

  // Display-only: the storefront also prints each price in the other currency
  // (USD→LBP or LBP→USD) when the administrator has set a platform rate. Never
  // changes cart totals.
  @Column({ name: 'show_prices_in_lbp', type: 'boolean', default: false })
  showPricesInLbp!: boolean;

  // The shop's primary currency for new items and the settings copy. Existing
  // items keep the currency they were saved in; the two-way converted line is
  // driven by each item's own currency, not by this preference.
  @Column({ name: 'currency', type: 'char', length: 3, default: 'USD' })
  currency: string = 'USD';

  // A turned-off section keeps its rows (editable and counted) but disappears
  // from the storefront and cannot receive new content. Once the same section is
  // off in every live shop, its unused plan allowance moves to the section that
  // stays on; see contentSectionCaps in subscription-policy.ts.
  @Column({ name: 'enable_posts_section', type: 'boolean', default: true })
  enablePostsSection: boolean = true;

  @Column({ name: 'enable_products_section', type: 'boolean', default: true })
  enableProductsSection: boolean = true;

  // Design/theme settings (colors, layout, fonts, etc.)
  @Column({ name: 'design_settings', type: 'json', nullable: true })
  designSettings!: DesignSettings | null;

  // Location fields (optional - for map display)
  @Column({
    name: 'latitude',
    type: 'decimal',
    precision: 10,
    scale: 8,
    nullable: true,
    comment: 'Latitude coordinate (-90 to 90)',
  })
  latitude!: number | null; // Decimal degrees, e.g., 33.8938

  @Column({
    name: 'longitude',
    type: 'decimal',
    precision: 11,
    scale: 8,
    nullable: true,
    comment: 'Longitude coordinate (-180 to 180)',
  })
  longitude!: number | null; // Decimal degrees, e.g., 35.5018

  @Column({
    name: 'address',
    type: 'varchar',
    length: 500,
    nullable: true,
    comment: 'Full street address',
  })
  address!: string | null; // Full street address

  @Column({
    name: 'city',
    type: 'varchar',
    length: 100,
    nullable: true,
    comment: 'City name',
  })
  city!: string | null; // City name (e.g., "Beirut")

  @Column({
    name: 'country',
    type: 'varchar',
    length: 100,
    nullable: true,
    comment: 'Country name (default: Lebanon)',
  })
  country!: string | null; // Country name (default: Lebanon)

  @Column({
    name: 'postal_code',
    type: 'varchar',
    length: 20,
    nullable: true,
    comment: 'Postal/ZIP code',
  })
  postalCode!: string | null; // Postal/ZIP code

  @Column({
    name: 'location_name',
    type: 'varchar',
    length: 200,
    nullable: true,
    comment: 'Custom location name (e.g., "Beirut Mall")',
  })
  locationName!: string | null; // Custom location name (e.g., "Beirut Mall")

  @Column({
    name: 'phone',
    type: 'varchar',
    length: 30,
    nullable: true,
    comment: 'Store phone number',
  })
  phone!: string | null; // Store phone number

  @Column({
    name: 'website',
    type: 'varchar',
    length: 500,
    nullable: true,
    comment: 'Store website URL',
  })
  website!: string | null; // Store website URL

  @Column({
    name: 'opening_hours',
    type: 'json',
    nullable: true,
    comment: 'Opening hours as JSON (e.g., {"mon": "9:00-18:00"})',
  })
  openingHours!: Record<string, string> | null; // e.g., {"mon": "9:00-18:00", "tue": "9:00-18:00"}

  // Verification Badge fields
  @Column({
    name: 'has_verification_badge',
    type: 'boolean',
    default: false,
    comment: 'Whether the store has a verification badge',
  })
  hasVerificationBadge!: boolean;

  @Column({
    name: 'verification_badge_granted_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
    comment: 'When the badge was granted',
  })
  verificationBadgeGrantedAt!: Date | null;

  @Column({
    name: 'verification_badge_granted_by',
    type: 'varchar',
    length: 36,
    nullable: true,
    comment: 'Admin user ID who granted the badge',
  })
  verificationBadgeGrantedBy!: string | null; // Admin user ID who granted the badge

  // True while the badge consumes one of the owner's plan-bundled slots. A
  // bundled badge is paid by the subscription, so it ends when that does;
  // monthly add-ons keep their own clock and never occupy a bundled slot.
  @Column({
    name: 'verification_included_in_plan',
    type: 'boolean',
    default: false,
    comment: 'Whether the current badge uses a plan-bundled slot',
  })
  verificationIncludedInPlan!: boolean;

  @Column({
    name: 'verification_badge_expires_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
    comment: 'Optional badge expiration date',
  })
  verificationBadgeExpiresAt!: Date | null; // Optional: badge expiration

  // The owner told the team they will not renew this badge. It never shortens
  // the paid month or grace window; it only records intent for the renewal
  // queue and clears on the next approval, extension, unlimited grant, or a
  // fresh owner request.
  @Column({
    name: 'renewal_declined_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  renewalDeclinedAt!: Date | null;

  // The owner asked the team to renew this add-on badge. The paid month and the
  // grace window are untouched; the administrator's queue shows the request and
  // approval or extension clears it.
  @Column({
    name: 'renewal_requested_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  renewalRequestedAt!: Date | null;

  // Set by the subscription sweeper once the plan grace window ends. The live
  // shop is locked and its media is moved into the lossless archive tier; both
  // clear automatically when the owner renews.
  @Column({
    name: 'subscription_locked_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  subscriptionLockedAt!: Date | null;

  @Column({
    name: 'media_archive_state',
    type: 'enum',
    enum: StoreMediaArchiveState,
    default: StoreMediaArchiveState.NONE,
  })
  mediaArchiveState: StoreMediaArchiveState = StoreMediaArchiveState.NONE;

  @Column({
    name: 'media_archived_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  mediaArchivedAt!: Date | null;

  @OneToMany(() => Showcase, (showcase) => showcase.store)
  posts!: Relation<Showcase[]>;

  @OneToMany(() => Product, (product) => product.store)
  products!: Relation<Product[]>;

  @OneToMany(() => StoreBranch, (branch) => branch.store)
  branches!: Relation<StoreBranch[]>;
}

// Branch hours are keyed by the canonical weekday (mon..sun). A missing day or
// an empty value means the branch is closed that day.
export type StoreOpeningHours = Record<string, string>;

@Entity({ name: 'store_branches', engine: 'InnoDB' })
@Index('idx_store_branches_store', ['storeId'])
@Index('idx_store_branches_order', ['storeId', 'sortOrder'])
export class StoreBranch extends BaseEntity {
  @Column({ name: 'store_id', type: 'varchar', length: 36 })
  storeId!: string;

  @ManyToOne(() => Store, (store) => store.branches, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'store_id',
    foreignKeyConstraintName: 'fk_store_branches_store',
  })
  store!: Relation<Store>;

  @Column({ type: 'varchar', length: 120 })
  name!: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  address!: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  city!: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  country!: string | null;

  @Column({ name: 'postal_code', type: 'varchar', length: 20, nullable: true })
  postalCode!: string | null;

  @Column({ type: 'decimal', precision: 10, scale: 8, nullable: true })
  latitude!: number | null;

  @Column({ type: 'decimal', precision: 11, scale: 8, nullable: true })
  longitude!: number | null;

  // Customer-facing call number. WhatsApp is stored as digits only because it
  // is turned into a wa.me link during checkout.
  @Column({ type: 'varchar', length: 30, nullable: true })
  phone!: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  whatsapp!: string | null;

  @Column({ name: 'opening_hours', type: 'json', nullable: true })
  openingHours!: StoreOpeningHours | null;

  // Validated Google Maps share link supplied by the owner. It is used for the
  // storefront directions action; the embedded map still uses coordinates.
  @Column({
    name: 'google_maps_url',
    type: 'varchar',
    length: 1000,
    nullable: true,
  })
  googleMapsUrl!: string | null;

  @Column({ name: 'is_primary', type: 'boolean', default: false })
  isPrimary!: boolean;

  @Column({ name: 'sort_order', type: 'int', default: 0 })
  sortOrder!: number;
}

@Entity({ name: 'subscription_plans', engine: 'InnoDB' })
@Index('uq_subscription_plans_slug', ['slug'], { unique: true })
@Index('idx_subscription_plans_active', ['isActive'])
export class SubscriptionPlan extends BaseEntity {
  @Column({ type: 'varchar', length: 100 })
  name!: string;

  @Column({ type: 'varchar', length: 100 })
  slug!: string; // e.g., 'free', 'basic', 'premium', 'enterprise'

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  // Price in cents (0 for free plans)
  @Column({ name: 'price_cents', type: 'bigint', unsigned: true, default: 0 })
  priceCents!: string;

  @Column({ name: 'currency', type: 'varchar', length: 3, default: 'USD' })
  currency!: string;

  @Column({
    name: 'billing_cycle',
    type: 'enum',
    enum: BillingCycle,
    default: BillingCycle.MONTHLY,
  })
  billingCycle!: BillingCycle;

  // Limits as JSON
  @Column({ name: 'limits', type: 'json' })
  limits!: SubscriptionLimits;

  // Whether this plan is available for new subscriptions
  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  // Sort order for display
  @Column({ name: 'sort_order', type: 'int', unsigned: true, default: 0 })
  sortOrder!: number;

  // Legacy tier mapping (for backward compatibility)
  @Column({
    name: 'legacy_tier',
    type: 'enum',
    enum: StoreSubscriptionTier,
    nullable: true,
  })
  legacyTier!: StoreSubscriptionTier | null;

  @OneToMany(() => UserSubscription, (us) => us.plan)
  userSubscriptions!: Relation<UserSubscription[]>;
}

@Entity({ name: 'user_subscriptions', engine: 'InnoDB' })
@Index('idx_user_subscriptions_user', ['userId'])
@Index('idx_user_subscriptions_plan', ['planId'])
@Index('idx_user_subscriptions_status', ['status'])
@Index('idx_user_subscriptions_expires', ['expiresAt'])
export class UserSubscription extends BaseEntity {
  @Column({ name: 'user_id', type: 'varchar', length: 36 })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'fk_user_subscriptions_user',
  })
  user!: Relation<User>;

  @Column({ name: 'plan_id', type: 'varchar', length: 36 })
  planId!: string;

  @ManyToOne(() => SubscriptionPlan, (plan) => plan.userSubscriptions, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'plan_id',
    foreignKeyConstraintName: 'fk_user_subscriptions_plan',
  })
  plan!: Relation<SubscriptionPlan>;

  @Column({
    type: 'enum',
    enum: SubscriptionStatus,
    default: SubscriptionStatus.PENDING,
  })
  status!: SubscriptionStatus;

  @Column({
    name: 'starts_at',
    type: 'datetime',
    precision: 6,
  })
  startsAt!: Date;

  @Column({
    name: 'expires_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  expiresAt!: Date | null;

  // The owner's answer to a renewal reminder. Declining never ends the paid
  // period; it only removes the row from the administrator's action queue and
  // clears when the subscription is extended.
  @Column({
    name: 'renewal_declined_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  renewalDeclinedAt!: Date | null;

  // The owner asked the team to renew. The request is informational until the
  // administrator extends or assigns a plan; it never moves the end date.
  @Column({
    name: 'renewal_requested_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  renewalRequestedAt!: Date | null;

  // For manual admin assignment
  @Column({ name: 'assigned_by', type: 'varchar', length: 36, nullable: true })
  assignedBy!: string | null;

  @Column({ name: 'notes', type: 'text', nullable: true })
  notes!: string | null;

  // Stripe/subscription provider reference
  @Column({ name: 'external_id', type: 'varchar', length: 255, nullable: true })
  externalId!: string | null;

  @Column({
    name: 'external_status',
    type: 'varchar',
    length: 50,
    nullable: true,
  })
  externalStatus!: string | null;
}

// Owner-defined categories for every shop type (menu or ecommerce). The table
// is store-scoped, while the plan quota counts rows across all owned shops.
@Entity({ name: 'store_categories', engine: 'InnoDB' })
@Index('uq_store_categories_store_name', ['storeId', 'name'], { unique: true })
@Index('idx_store_categories_store_sort', ['storeId', 'sortOrder'])
export class StoreCategory extends BaseEntity {
  @Column({ name: 'store_id', type: 'varchar', length: 36 })
  storeId!: string;

  @ManyToOne(() => Store, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'store_id',
    foreignKeyConstraintName: 'fk_store_categories_store',
  })
  store!: Relation<Store>;

  @Column({ type: 'varchar', length: 100 })
  name!: string;

  @Column({ name: 'sort_order', type: 'int', unsigned: true, default: 0 })
  sortOrder!: number;

  // Legacy direct image link. The owner console uploads pictures now, but rows
  // created before that keep their URL so no storefront loses a card image.
  @Column({ name: 'image_url', type: 'varchar', length: 2048, nullable: true })
  imageUrl!: string | null;

  // Processed media variant key for the uploaded card picture. The bytes are a
  // store-scoped media asset (`category_image`), so a locked shop archives and
  // restores them with the rest of its media.
  @Column({
    name: 'image_key',
    type: 'varchar',
    length: 512,
    collation: 'utf8mb4_bin',
    nullable: true,
  })
  imageKey!: string | null;
}

export enum ProductStatus {
  DRAFT = 'draft',
  ACTIVE = 'active',
  ARCHIVED = 'archived',
  OUT_OF_STOCK = 'out_of_stock',
}

export enum ProductCategory {
  FOOD = 'food',
  BEVERAGE = 'beverage',
  MERCHANDISE = 'merchandise',
  SERVICE = 'service',
  OTHER = 'other',
}

@Entity({ name: 'products', engine: 'InnoDB' })
@Index('uq_products_slug', ['slug'], { unique: true })
@Index('idx_products_store', ['storeId'])
@Index('idx_products_status', ['status'])
@Index('idx_products_category', ['category'])
@Index('idx_products_store_status_created', ['storeId', 'status', 'createdAt'])
@Index('idx_products_admin_archive', ['adminArchivedAt'])
export class Product extends BaseEntity {
  // Ordinary and worker saves must never overwrite a concurrent moderation action.
  @Column({
    name: 'admin_archived_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
    update: false,
  })
  adminArchivedAt!: Date | null;

  @Column({ name: 'store_id', type: 'varchar', length: 36 })
  storeId!: string;

  @ManyToOne(() => Store, (store) => store.products, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'store_id',
    foreignKeyConstraintName: 'fk_products_store',
  })
  store!: Relation<Store>;

  @Column({ type: 'varchar', length: 191 })
  slug!: string;

  @Column({ type: 'varchar', length: 200 })
  name!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  // Price in smallest currency unit (e.g., cents for USD, fils for SAR)
  @Column({ name: 'price_cents', type: 'bigint', unsigned: true })
  priceCents!: string;

  // Optional old price while the item is on sale. Shoppers always pay
  // priceCents; this column only feeds the crossed-out label and the badge, so
  // carts, checkout and plan arithmetic keep reading one amount.
  @Column({
    name: 'compare_at_price_cents',
    type: 'bigint',
    unsigned: true,
    nullable: true,
  })
  compareAtPriceCents!: string | null;

  @Column({ name: 'currency', type: 'varchar', length: 3, default: 'USD' })
  currency!: string;

  // Legacy fixed category kept for older rows; new writes use categoryId.
  @Column({
    type: 'enum',
    enum: ProductCategory,
    default: ProductCategory.OTHER,
  })
  category!: ProductCategory;

  @Column({ name: 'category_id', type: 'varchar', length: 36, nullable: true })
  categoryId!: string | null;

  @ManyToOne(() => StoreCategory, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'category_id',
    foreignKeyConstraintName: 'fk_products_category',
  })
  categoryRef!: Relation<StoreCategory | null>;

  @Column({ type: 'enum', enum: ProductStatus, default: ProductStatus.DRAFT })
  status!: ProductStatus;

  // SKU for inventory management
  @Column({ name: 'sku', type: 'varchar', length: 100, nullable: true })
  sku!: string | null;

  // Stock quantity (null = unlimited/track disabled)
  @Column({
    name: 'stock_quantity',
    type: 'int',
    unsigned: true,
    nullable: true,
  })
  stockQuantity!: number | null;

  // Weight in grams for shipping
  @Column({ name: 'weight_grams', type: 'int', unsigned: true, nullable: true })
  weightGrams!: number | null;

  // Media references for product images
  @Column({ name: 'image_keys', type: 'json', nullable: true })
  imageKeys!: string[] | null; // Array of storage keys

  // Tags for filtering/search
  @Column({ type: 'json', nullable: true })
  tags!: string[] | null;

  // Owner-defined choices (size, color, ...) shown before adding to cart.
  @Column({ type: 'json', nullable: true })
  options!: ProductOptionGroup[] | null;

  // Sort order within store
  @Column({ name: 'sort_order', type: 'int', unsigned: true, default: 0 })
  sortOrder!: number;

  // Whether product requires shipping
  @Column({ name: 'requires_shipping', type: 'boolean', default: true })
  requiresShipping!: boolean;
}

export enum CartStatus {
  ACTIVE = 'active',
  CHECKED_OUT = 'checked_out',
  ABANDONED = 'abandoned',
  EXPIRED = 'expired',
}

@Entity({ name: 'carts', engine: 'InnoDB' })
@Index('idx_carts_user', ['userId'])
@Index('idx_carts_visitor', ['visitorId'])
@Index('idx_carts_store', ['storeId'])
@Index('idx_carts_status', ['status'])
export class Cart extends BaseEntity {
  @Column({ name: 'user_id', type: 'varchar', length: 36, nullable: true })
  userId!: string | null;

  @Column({ name: 'visitor_id', type: 'varchar', length: 255, nullable: true })
  visitorId!: string | null;

  @Column({ name: 'store_id', type: 'varchar', length: 36 })
  storeId!: string;

  @ManyToOne(() => Store, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'store_id',
    foreignKeyConstraintName: 'fk_carts_store',
  })
  store!: Relation<Store>;

  @Column({ name: 'currency', type: 'varchar', length: 3, default: 'USD' })
  currency!: string;

  @Column({
    type: 'enum',
    enum: CartStatus,
    default: CartStatus.ACTIVE,
  })
  status!: CartStatus;

  @Column({ name: 'customer_notes', type: 'text', nullable: true })
  customerNotes!: string | null;

  @Column({
    name: 'expires_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  expiresAt!: Date | null;

  @OneToMany(() => CartItem, (item) => item.cart)
  items!: Relation<CartItem[]>;
}

@Entity({ name: 'cart_items', engine: 'InnoDB' })
@Index('idx_cart_items_cart', ['cartId'])
@Index('idx_cart_items_product', ['productId'])
export class CartItem extends BaseEntity {
  @Column({ name: 'cart_id', type: 'varchar', length: 36 })
  cartId!: string;

  @ManyToOne(() => Cart, (cart) => cart.items, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'cart_id',
    foreignKeyConstraintName: 'fk_cart_items_cart',
  })
  cart!: Relation<Cart>;

  @Column({ name: 'product_id', type: 'varchar', length: 36 })
  productId!: string;

  @ManyToOne(() => Product, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'product_id',
    foreignKeyConstraintName: 'fk_cart_items_product',
  })
  product!: Relation<Product>;

  @Column({ name: 'quantity', type: 'int', unsigned: true, default: 1 })
  quantity!: number;

  @Column({ name: 'unit_price_cents', type: 'bigint', unsigned: true })
  unitPriceCents!: string;

  @Column({ name: 'product_name', type: 'varchar', length: 200 })
  productName!: string;

  @Column({ name: 'product_slug', type: 'varchar', length: 191 })
  productSlug!: string;

  @Column({ name: 'notes', type: 'text', nullable: true })
  notes!: string | null;

  // Snapshot of the chosen values at add-to-cart time. Renaming a product
  // option later must not rewrite lines that are already in a cart.
  @Column({ name: 'selected_options', type: 'json', nullable: true })
  selectedOptions!: SelectedProductOption[] | null;
}

@Entity({ name: 'media_assets', engine: 'InnoDB' })
@Index('idx_media_assets_showcase_position', ['showcaseId', 'position'])
@Index('idx_media_assets_showcase_kind', ['showcaseId', 'kind'])
@Index('idx_media_assets_status_created', ['status', 'createdAt'])
@Index('uq_media_assets_original_key', ['originalKey'], { unique: true })
@Index('idx_media_assets_admin_archive', ['adminArchivedAt'])
export class MediaAsset extends BaseEntity {
  // Ordinary and worker saves must never overwrite a concurrent moderation action.
  @Column({
    name: 'admin_archived_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
    update: false,
  })
  adminArchivedAt!: Date | null;

  @Column({ name: 'processing_limits', type: 'json', nullable: true })
  processingLimits!: ProcessingLimits | null;

  @Column({
    name: 'upload_expires_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  uploadExpiresAt!: Date | null;

  // Exactly one parent owns an asset; ownership cannot be supplied separately.
  @Column({ name: 'showcase_id', type: 'varchar', length: 36, nullable: true })
  showcaseId!: string | null;

  @Column({ name: 'store_id', type: 'varchar', length: 36, nullable: true })
  storeId!: string | null;

  @ManyToOne(() => Store, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'store_id', foreignKeyConstraintName: 'fk_media_store' })
  store!: Relation<Store | null>;

  @Column({ name: 'product_id', type: 'varchar', length: 36, nullable: true })
  productId!: string | null;

  @ManyToOne(() => Product, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({
    name: 'product_id',
    foreignKeyConstraintName: 'fk_media_product',
  })
  product!: Relation<Product | null>;

  @Column({ type: 'varchar', length: 24, default: 'post' })
  purpose!:
    | 'post'
    | 'store_logo'
    | 'store_banner'
    | 'store_carousel'
    | 'product_image'
    | 'store_story'
    | 'category_image';

  // Explicit cleanup must remove storage objects before metadata is deleted.
  @ManyToOne(() => Showcase, (showcase) => showcase.mediaAssets, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'showcase_id',
    foreignKeyConstraintName: 'fk_media_showcase',
  })
  showcase!: Relation<Showcase | null>;

  @Column({ type: 'enum', enum: MediaKind })
  kind!: MediaKind;

  @Column({ type: 'enum', enum: MediaStatus, default: MediaStatus.PENDING })
  status!: MediaStatus;

  @Column({
    name: 'original_key',
    type: 'varchar',
    length: 512,
    collation: 'utf8mb4_bin',
    nullable: true,
  })
  originalKey!: string | null;

  @Column({ name: 'mime_type', type: 'varchar', length: 100 })
  mimeType!: string;

  // MySQL BIGINT values stay strings to avoid JavaScript integer precision loss.
  @Column({ name: 'size_bytes', type: 'bigint', unsigned: true })
  sizeBytes!: string;

  @Column({ type: 'int', unsigned: true, nullable: true })
  width!: number | null;

  @Column({ type: 'int', unsigned: true, nullable: true })
  height!: number | null;

  @Column({ name: 'duration_ms', type: 'int', unsigned: true, nullable: true })
  durationMs!: number | null;

  @Column({ name: 'alt_text', type: 'varchar', length: 500, nullable: true })
  altText!: string | null;

  @Column({ type: 'int', unsigned: true, default: 0 })
  position!: number;

  @OneToMany(() => MediaVariant, (variant) => variant.asset)
  variants!: Relation<MediaVariant[]>;
}

@Entity({ name: 'media_variants', engine: 'InnoDB' })
@Index('uq_media_variants_asset_label', ['assetId', 'label'], { unique: true })
@Index('uq_media_variants_storage_key', ['storageKey'], { unique: true })
export class MediaVariant extends BaseEntity {
  @Column({ name: 'asset_id', type: 'varchar', length: 36 })
  assetId!: string;

  @ManyToOne(() => MediaAsset, (asset) => asset.variants, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'asset_id',
    foreignKeyConstraintName: 'fk_variants_asset',
  })
  asset!: Relation<MediaAsset>;

  // Examples: avif-480, webp-1080, mp4-720, poster-jpeg.
  @Column({ type: 'varchar', length: 64 })
  label!: string;

  @Column({
    name: 'storage_key',
    type: 'varchar',
    length: 512,
    collation: 'utf8mb4_bin',
  })
  storageKey!: string;

  @Column({ name: 'mime_type', type: 'varchar', length: 100 })
  mimeType!: string;

  @Column({ name: 'size_bytes', type: 'bigint', unsigned: true })
  sizeBytes!: string;

  @Column({ type: 'int', unsigned: true })
  width!: number;

  @Column({ type: 'int', unsigned: true })
  height!: number;

  @Column({ name: 'duration_ms', type: 'int', unsigned: true, nullable: true })
  durationMs!: number | null;
}

// One 24-hour story per row. The media asset is owned by the shop (purpose
// store_story) and referenced exactly once; the optional link follows the same
// "one product or one section" rule as posts.
@Entity({ name: 'store_stories', engine: 'InnoDB' })
@Index('uq_store_stories_media', ['mediaAssetId'], { unique: true })
@Index('idx_store_stories_store_expires', ['storeId', 'expiresAt'])
@Index('idx_store_stories_expires', ['expiresAt'])
@Index('idx_store_stories_owner', ['ownerId'])
export class StoreStory extends BaseEntity {
  @Column({ name: 'store_id', type: 'varchar', length: 36 })
  storeId!: string;

  @ManyToOne(() => Store, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'store_id',
    foreignKeyConstraintName: 'fk_store_stories_store',
  })
  store!: Relation<Store>;

  // Denormalized like showcases.owner_id so owner listings stay one lookup.
  @Column({ name: 'owner_id', type: 'varchar', length: 36 })
  ownerId!: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'owner_id',
    foreignKeyConstraintName: 'fk_store_stories_owner',
  })
  owner!: Relation<User>;

  @Column({ name: 'media_asset_id', type: 'varchar', length: 36 })
  mediaAssetId!: string;

  @ManyToOne(() => MediaAsset, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'media_asset_id',
    foreignKeyConstraintName: 'fk_store_stories_media',
  })
  media!: Relation<MediaAsset>;

  @Column({
    name: 'linked_product_id',
    type: 'varchar',
    length: 36,
    nullable: true,
  })
  linkedProductId!: string | null;

  @ManyToOne(() => Product, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'linked_product_id',
    foreignKeyConstraintName: 'fk_store_stories_product',
  })
  linkedProduct!: Relation<Product | null>;

  @Column({
    name: 'linked_category_id',
    type: 'varchar',
    length: 36,
    nullable: true,
  })
  linkedCategoryId!: string | null;

  @ManyToOne(() => StoreCategory, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'linked_category_id',
    foreignKeyConstraintName: 'fk_store_stories_category',
  })
  linkedCategory!: Relation<StoreCategory | null>;

  @Column({ name: 'expires_at', type: 'datetime', precision: 6 })
  expiresAt!: Date;
}

@Entity({ name: 'post_engagement', engine: 'InnoDB' })
export class PostEngagement {
  // This table is keyed by post_id and has no generated id or created_at.
  @UpdateDateColumn({ name: 'updated_at', type: 'datetime', precision: 6 })
  updatedAt!: Date;

  @Column({
    name: 'last_batch_id',
    type: 'varchar',
    length: 36,
    nullable: true,
  })
  lastBatchId!: string | null;

  @PrimaryColumn({ name: 'post_id', type: 'varchar', length: 36 })
  postId!: string;

  @ManyToOne(() => Showcase, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'post_id',
    foreignKeyConstraintName: 'fk_engagement_post',
  })
  post!: Relation<Showcase>;

  @Column({ name: 'likes_count', type: 'int', unsigned: true, default: 0 })
  likesCount!: number;

  @Column({ name: 'views_count', type: 'int', unsigned: true, default: 0 })
  viewsCount!: number;
}

@Entity({ name: 'post_likes', engine: 'InnoDB' })
@Index('uq_post_likes_post_voter', ['postId', 'voterId'], { unique: true })
@Index('idx_post_likes_post', ['postId'])
export class PostLike extends BaseEntity {
  @Column({ name: 'post_id', type: 'varchar', length: 36 })
  postId!: string;

  @Column({ name: 'voter_id', type: 'varchar', length: 255 })
  voterId!: string;

  @Column({
    name: 'voter_type',
    type: 'enum',
    enum: ['user', 'visitor'],
  })
  voterType!: 'user' | 'visitor';

  @ManyToOne(() => Showcase, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'post_id',
    foreignKeyConstraintName: 'fk_postlike_post',
  })
  post!: Relation<Showcase>;
}

// ============================================
// Boost System Entities
// ============================================

export enum BoostTransactionType {
  PURCHASE = 'purchase',
  ADMIN_GRANT = 'admin_grant',
  ADMIN_DEDUCT = 'admin_deduct',
  CAMPAIGN_SPEND = 'campaign_spend',
  REFUND = 'refund',
  EXPIRED = 'expired',
}

export enum BoostTransactionReferenceType {
  CAMPAIGN = 'campaign',
  PAYMENT = 'payment',
  ADMIN = 'admin',
  SYSTEM = 'system',
}

export enum BoostCampaignStatus {
  DRAFT = 'draft',
  PENDING_REVIEW = 'pending_review',
  ACTIVE = 'active',
  PAUSED = 'paused',
  COMPLETED = 'completed',
  REJECTED = 'rejected',
  CANCELLED = 'cancelled',
}

export enum BoostTargetType {
  SHOWCASE = 'showcase',
  STORE = 'store',
}

export enum BoostBidStrategy {
  CPC = 'cpc',
  CPM = 'cpm',
  AUTO = 'auto',
}

@Entity({
  name: 'boost_coins',
  engine: 'InnoDB',
  comment: 'User boost coin balances',
})
export class BoostCoin extends TimestampedEntity {
  @PrimaryColumn({
    name: 'user_id',
    type: 'varchar',
    length: 36,
    comment: 'User ID',
  })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT', onUpdate: 'RESTRICT' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'fk_boost_coins_user',
  })
  user!: Relation<User>;

  @Column({
    name: 'balance',
    type: 'bigint',
    unsigned: true,
    default: '0',
    comment: 'Current boost coin balance',
  })
  balance!: string; // BIGINT as string
}

export interface BoostTransactionMetadata {
  paymentProvider?: string;
  paymentId?: string;
  paymentMethod?: string;
  adminNotes?: string;
  campaignName?: string;
  [key: string]: unknown;
}

@Entity({
  name: 'boost_transactions',
  engine: 'InnoDB',
  comment: 'Boost coin transaction history',
})
@Index('operation_id', ['operationId'], { unique: true })
@Index('idx_boost_transactions_user', ['userId'])
@Index('idx_boost_transactions_reference', ['referenceId', 'referenceType'])
@Index('idx_boost_transactions_created', ['createdAt'])
export class BoostTransaction {
  @PrimaryGeneratedColumn('uuid', { comment: 'Transaction UUID' })
  id!: string;

  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 6 })
  createdAt!: Date;

  @Column({
    name: 'operation_id',
    type: 'varchar',
    length: 100,
    nullable: true,
    collation: 'utf8mb4_bin',
  })
  operationId!: string | null;

  @Column({ name: 'user_id', type: 'varchar', length: 36, comment: 'User ID' })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT', onUpdate: 'RESTRICT' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'fk_boost_transactions_user',
  })
  user!: Relation<User>;

  @Column({
    name: 'type',
    type: 'enum',
    enum: BoostTransactionType,
    comment: 'Transaction type',
  })
  type!: BoostTransactionType;

  @Column({
    name: 'amount',
    type: 'bigint',
    comment: 'Coin amount (positive for credit, negative for debit)',
  }) // signed BIGINT
  amount!: string; // Can be negative

  @Column({
    name: 'balance_before',
    type: 'bigint',
    unsigned: true,
    comment: 'Balance before transaction',
  })
  balanceBefore!: string;

  @Column({
    name: 'balance_after',
    type: 'bigint',
    unsigned: true,
    comment: 'Balance after transaction',
  })
  balanceAfter!: string;

  @Column({
    name: 'reference_id',
    type: 'varchar',
    length: 36,
    nullable: true,
    comment: 'Reference ID (campaign ID, payment ID, etc.)',
  })
  referenceId!: string | null;

  @Column({
    name: 'reference_type',
    type: 'enum',
    enum: BoostTransactionReferenceType,
    nullable: true,
    comment: 'Reference type',
  })
  referenceType!: BoostTransactionReferenceType | null;

  @Column({
    name: 'description',
    type: 'varchar',
    length: 500,
    nullable: true,
    comment: 'Transaction description',
  })
  description!: string | null;

  @Column({
    name: 'metadata',
    type: 'json',
    nullable: true,
    comment: 'Additional metadata (payment details, admin notes, etc.)',
  })
  metadata!: BoostTransactionMetadata | null;
}

export interface BoostTargeting {
  // Geographic targeting
  countries?: string[]; // Country codes
  cities?: string[];
  // Lebanon-specific: districts, areas
  districts?: string[];
  radiusKm?: number; // From lat/lng
  latitude?: number;
  longitude?: number;

  // Interest targeting
  interests?: string[]; // e.g., 'fashion', 'food', 'electronics'

  // Demographic targeting
  ageMin?: number;
  ageMax?: number;
  genders?: ('male' | 'female' | 'other')[];

  // Behavioral targeting
  // e.g., users who engaged with similar content
  lookalikeOfStoreId?: string;
  retargeting?: boolean; // Show to users who visited the store

  // Device/Platform targeting
  devices?: ('mobile' | 'desktop' | 'tablet')[];
  platforms?: ('web' | 'ios' | 'android')[];

  // Schedule targeting
  daysOfWeek?: number[]; // 0-6 (Sun-Sat)
  hoursOfDay?: number[]; // 0-23 UTC
}

export interface BoostCreative {
  headline?: string; // Override showcase/store title
  description?: string; // Override description
  callToAction?:
    'shop_now' | 'learn_more' | 'visit_store' | 'contact' | 'book_now';
  mediaKey?: string; // Override media (storage key)
  displayUrl?: string; // Custom display URL
}

@Entity({
  name: 'boost_campaigns',
  engine: 'InnoDB',
  comment: 'Boost ad campaigns',
})
@Index('idx_boost_campaigns_user', ['userId'])
@Index('idx_boost_campaigns_target', [
  'targetType',
  'targetStoreId',
  'targetShowcaseId',
])
@Index('idx_boost_campaigns_status', ['status'])
@Index('idx_boost_campaigns_schedule', ['startAt', 'endAt'])
export class BoostCampaign extends TimestampedEntity {
  @PrimaryGeneratedColumn('uuid', { comment: 'Campaign UUID' })
  id!: string;

  @Column({
    name: 'user_id',
    type: 'varchar',
    length: 36,
    comment: 'Campaign owner (advertiser)',
  })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT', onUpdate: 'RESTRICT' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'fk_boost_campaigns_user',
  })
  user!: Relation<User>;

  @Column({
    name: 'name',
    type: 'varchar',
    length: 100,
    comment: 'Campaign name',
  })
  name!: string;

  @Column({
    name: 'target_type',
    type: 'enum',
    enum: BoostTargetType,
    comment: 'What is being boosted',
  })
  targetType!: BoostTargetType;

  @Column({
    name: 'target_store_id',
    type: 'varchar',
    length: 36,
    nullable: true,
  })
  targetStoreId!: string | null;

  @Column({
    name: 'target_showcase_id',
    type: 'varchar',
    length: 36,
    nullable: true,
  })
  targetShowcaseId!: string | null;

  @ManyToOne(() => Store, { onDelete: 'RESTRICT', onUpdate: 'RESTRICT' })
  @JoinColumn({
    name: 'target_store_id',
    foreignKeyConstraintName: 'fk_boost_campaigns_store',
  })
  targetStore!: Relation<Store | null>;

  @ManyToOne(() => Showcase, { onDelete: 'RESTRICT', onUpdate: 'RESTRICT' })
  @JoinColumn({
    name: 'target_showcase_id',
    foreignKeyConstraintName: 'fk_boost_campaigns_showcase',
  })
  targetShowcase!: Relation<Showcase | null>;

  get targetId(): string {
    return this.targetType === BoostTargetType.STORE
      ? this.targetStoreId!
      : this.targetShowcaseId!;
  }

  toJSON() {
    const { targetStoreId, targetShowcaseId, ...campaign } = this;
    return { ...campaign, targetId: this.targetId };
  }

  @Column({
    name: 'status',
    type: 'enum',
    enum: BoostCampaignStatus,
    default: BoostCampaignStatus.DRAFT,
    comment: 'Campaign status',
  })
  status!: BoostCampaignStatus;

  @Column({
    name: 'budget_coins',
    type: 'bigint',
    unsigned: true,
    comment: 'Total budget in boost coins',
  })
  budgetCoins!: string; // Total budget in coins

  @Column({
    name: 'spent_coins',
    type: 'bigint',
    unsigned: true,
    default: '0',
    comment: 'Coins spent so far',
  })
  spentCoins!: string;

  @Column({
    name: 'daily_budget_coins',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    comment: 'Optional daily budget cap',
  })
  dailyBudgetCoins!: string | null;

  @Column({
    name: 'bid_strategy',
    type: 'enum',
    enum: BoostBidStrategy,
    default: BoostBidStrategy.AUTO,
    comment: 'Bidding strategy',
  })
  bidStrategy!: BoostBidStrategy;

  @Column({
    name: 'bid_amount_coins',
    type: 'bigint',
    unsigned: true,
    nullable: true,
    comment: 'Manual bid amount (for cpc/cpm)',
  })
  bidAmountCoins!: string | null; // Manual bid for CPC/CPM

  @Column({
    name: 'targeting',
    type: 'json',
    comment: 'Targeting criteria (location, interests, demographics, etc.)',
  })
  targeting!: BoostTargeting;

  @Column({
    name: 'creative',
    type: 'json',
    nullable: true,
    comment: 'Ad creative override (headline, description, CTA, media)',
  })
  creative!: BoostCreative | null;

  @Column({
    name: 'start_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
    comment: 'Campaign start time',
  })
  startAt!: Date | null;

  @Column({
    name: 'end_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
    comment: 'Campaign end time',
  })
  endAt!: Date | null;

  @Column({
    name: 'paused_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
    comment: 'When paused by user',
  })
  pausedAt!: Date | null;

  @Column({
    name: 'rejected_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
    comment: 'When rejected by admin',
  })
  rejectedAt!: Date | null;

  @Column({
    name: 'rejection_reason',
    type: 'varchar',
    length: 500,
    nullable: true,
    comment: 'Reason for rejection',
  })
  rejectionReason!: string | null;

  @Column({
    name: 'completed_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
    comment: 'When completed (budget exhausted or time ended)',
  })
  completedAt!: Date | null;
}

export interface BoostCampaignPerformanceData {
  impressions: number;
  clicks: number;
  spendCoins: number;
}

@Entity({
  name: 'boost_campaign_performance',
  engine: 'InnoDB',
  comment: 'Daily campaign performance metrics',
})
@Index('idx_boost_performance_date', ['date'])
export class BoostCampaignPerformance extends TimestampedEntity {
  @PrimaryColumn({
    name: 'campaign_id',
    type: 'varchar',
    length: 36,
    comment: 'Campaign ID',
  })
  campaignId!: string;

  @ManyToOne(() => BoostCampaign, {
    onDelete: 'RESTRICT',
    onUpdate: 'RESTRICT',
  })
  @JoinColumn({
    name: 'campaign_id',
    foreignKeyConstraintName: 'fk_boost_performance_campaign',
  })
  campaign!: Relation<BoostCampaign>;

  @PrimaryColumn({ type: 'date', comment: 'Stat date (UTC)' })
  date!: string; // UTC date

  @Column({
    name: 'impressions',
    type: 'bigint',
    unsigned: true,
    default: '0',
    comment: 'Ad impressions',
  })
  impressions!: string;

  @Column({
    name: 'clicks',
    type: 'bigint',
    unsigned: true,
    default: '0',
    comment: 'Ad clicks',
  })
  clicks!: string;

  @Column({
    name: 'spend_coins',
    type: 'bigint',
    unsigned: true,
    default: '0',
    comment: 'Coins spent this day',
  })
  spendCoins!: string;
}

@Entity({
  name: 'boost_settings',
  engine: 'InnoDB',
  comment: 'Boost system admin settings',
})
export class BoostSetting {
  @UpdateDateColumn({ name: 'updated_at', type: 'datetime', precision: 6 })
  updatedAt!: Date;

  @PrimaryColumn({
    name: 'key',
    type: 'varchar',
    length: 100,
    comment: 'Setting key',
  })
  key!: string;

  @Column({
    name: 'value',
    type: 'json',
    comment: 'Setting value (JSON for flexibility)',
  })
  value!: number | boolean;

  @Column({
    name: 'description',
    type: 'varchar',
    length: 500,
    nullable: true,
    comment: 'Setting description',
  })
  description!: string | null;

  @Column({
    name: 'updated_by',
    type: 'varchar',
    length: 36,
    nullable: true,
    comment: 'Admin user who last updated',
  })
  updatedBy!: string | null; // Admin user ID

  // Note: createdAt/updatedAt from BaseEntity
  // No user relation to avoid circular deps
}

// Team access is deliberately narrow: a member authors shop content, while the
// owner keeps every account-level control (settings, design, plan, deletion).
export enum StoreMemberRole {
  EDITOR = 'editor',
}

@Entity({ name: 'store_members', engine: 'InnoDB' })
@Index('uq_store_members_store_user', ['storeId', 'userId'], { unique: true })
@Index('idx_store_members_user', ['userId'])
export class StoreMember extends BaseEntity {
  @Column({ name: 'store_id', type: 'varchar', length: 36 })
  storeId!: string;

  @ManyToOne(() => Store, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'store_id',
    foreignKeyConstraintName: 'fk_store_members_store',
  })
  store!: Relation<Store>;

  @Column({ name: 'user_id', type: 'varchar', length: 36 })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'fk_store_members_user',
  })
  user!: Relation<User>;

  @Column({
    type: 'enum',
    enum: StoreMemberRole,
    default: StoreMemberRole.EDITOR,
  })
  role: StoreMemberRole = StoreMemberRole.EDITOR;
}

// The shops a store-scoped administrator may oversee in the admin workspace.
// Global administrators hold no rows here; their scope column says `all`.
@Entity({ name: 'admin_store_assignments', engine: 'InnoDB' })
@Index('uq_admin_store_assignments_user_store', ['userId', 'storeId'], {
  unique: true,
})
@Index('idx_admin_store_assignments_store', ['storeId'])
export class AdminStoreAssignment extends BaseEntity {
  @Column({ name: 'user_id', type: 'varchar', length: 36 })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'fk_admin_store_assignments_user',
  })
  user!: Relation<User>;

  @Column({ name: 'store_id', type: 'varchar', length: 36 })
  storeId!: string;

  @ManyToOne(() => Store, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'store_id',
    foreignKeyConstraintName: 'fk_admin_store_assignments_store',
  })
  store!: Relation<Store>;
}

// Only pending invitations are stored: accepting, declining, or cancelling
// removes the row, so the same Gmail address can be invited again later.
@Entity({ name: 'store_invitations', engine: 'InnoDB' })
@Index('uq_store_invitations_store_email', ['storeId', 'email'], {
  unique: true,
})
@Index('idx_store_invitations_email', ['email'])
@Index('idx_store_invitations_expires', ['expiresAt'])
export class StoreInvitation extends BaseEntity {
  @Column({ name: 'store_id', type: 'varchar', length: 36 })
  storeId!: string;

  @ManyToOne(() => Store, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'store_id',
    foreignKeyConstraintName: 'fk_store_invitations_store',
  })
  store!: Relation<Store>;

  // Always stored trimmed and lower-cased, matching a Google account email.
  @Column({ type: 'varchar', length: 254 })
  email!: string;

  @Column({ name: 'invited_by_id', type: 'varchar', length: 36 })
  invitedById!: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'invited_by_id',
    foreignKeyConstraintName: 'fk_store_invitations_invited_by',
  })
  invitedBy!: Relation<User>;

  @Column({ name: 'expires_at', type: 'datetime', precision: 6 })
  expiresAt!: Date;
}

export enum VerificationRequestStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  WITHDRAWN = 'withdrawn',
}

// One application for a monthly verification badge. The owner supplies the
// identity an administrator reviews; the price is snapshotted so a later plan
// change cannot rewrite what the admin was asked to collect. Approval starts
// or extends the badge on the store itself.
@Entity({ name: 'store_verification_requests', engine: 'InnoDB' })
@Index('idx_store_verification_requests_status', ['status', 'createdAt'])
@Index('idx_store_verification_requests_store', ['storeId', 'createdAt'])
@Index('idx_store_verification_requests_owner', ['ownerId', 'createdAt'])
export class StoreVerificationRequest extends BaseEntity {
  @Column({ name: 'store_id', type: 'varchar', length: 36 })
  storeId!: string;

  @ManyToOne(() => Store, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'store_id',
    foreignKeyConstraintName: 'fk_store_verification_requests_store',
  })
  store!: Relation<Store>;

  @Column({ name: 'owner_id', type: 'varchar', length: 36 })
  ownerId!: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'owner_id',
    foreignKeyConstraintName: 'fk_store_verification_requests_owner',
  })
  owner!: Relation<User>;

  @Column({ name: 'applicant_name', type: 'varchar', length: 120 })
  applicantName!: string;

  // Normalized to +961XXXXXXXX before it is stored, so the admin always sees
  // one callable Lebanese number regardless of how it was typed.
  @Column({ type: 'varchar', length: 20 })
  phone!: string;

  @Column({ type: 'text', nullable: true })
  note!: string | null;

  @Column({
    type: 'enum',
    enum: VerificationRequestStatus,
    default: VerificationRequestStatus.PENDING,
  })
  status: VerificationRequestStatus = VerificationRequestStatus.PENDING;

  // Plans may bundle the badge (price 0) or sell it monthly (price > 0).
  @Column({ name: 'included_in_plan', type: 'boolean', default: false })
  includedInPlan!: boolean;

  @Column({ name: 'price_cents', type: 'bigint', unsigned: true, default: 0 })
  priceCents!: string;

  // The paid month the approval granted. Kept on the request so the admin
  // queue and the owner can see exactly what an approval produced.
  @Column({
    name: 'period_starts_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  periodStartsAt!: Date | null;

  @Column({
    name: 'period_ends_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  periodEndsAt!: Date | null;

  @Column({ name: 'reviewed_by', type: 'varchar', length: 36, nullable: true })
  reviewedBy!: string | null;

  @Column({
    name: 'reviewed_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  reviewedAt!: Date | null;

  @Column({ name: 'review_note', type: 'varchar', length: 500, nullable: true })
  reviewNote!: string | null;
}

// The two events the platform reminds owners about. A paid plan and an add-on
// badge renew separately; a plan-bundled badge is covered by the plan notice.
export enum RenewalKind {
  SUBSCRIPTION = 'subscription',
  VERIFICATION = 'verification',
}

// One stored reminder per target and due instant. The unique dedupe key makes
// the midnight sweep idempotent, so a restart, a catch-up read, or a second API
// instance can never create a duplicate notice.
@Entity({ name: 'renewal_notices', engine: 'InnoDB' })
@Index('uq_renewal_notices_dedupe', ['dedupeKey'], { unique: true })
@Index('idx_renewal_notices_user', ['userId', 'seenAt', 'createdAt'])
@Index('idx_renewal_notices_subscription', ['subscriptionId'])
@Index('idx_renewal_notices_store', ['storeId'])
@Index('idx_renewal_notices_due', ['dueAt'])
export class RenewalNotice extends BaseEntity {
  // Who sees the reminder. Badge notices go to the shop owner, never a member.
  @Column({ name: 'user_id', type: 'varchar', length: 36 })
  userId!: string;

  @Column({ type: 'enum', enum: RenewalKind })
  kind!: RenewalKind;

  // Exactly one target column is set for each kind. Deliberately no foreign
  // keys: notices are disposable, and a permanent shop purge must not be
  // blocked by an old reminder row.
  @Column({
    name: 'subscription_id',
    type: 'varchar',
    length: 36,
    nullable: true,
  })
  subscriptionId!: string | null;

  @Column({ name: 'store_id', type: 'varchar', length: 36, nullable: true })
  storeId!: string | null;

  // The target's expiry when the reminder was created. A renewal changes the
  // target's expiry, which makes this notice stale and hides it everywhere.
  @Column({ name: 'due_at', type: 'datetime', precision: 6 })
  dueAt!: Date;

  @Column({
    name: 'seen_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  seenAt!: Date | null;

  // `${kind}:${targetId}:${dueAt.getTime()}`; unique at the database level.
  @Column({
    name: 'dedupe_key',
    type: 'varchar',
    length: 191,
    collation: 'utf8mb4_bin',
  })
  dedupeKey!: string;
}

export const databaseEntities = [
  WebsiteSettings,
  AdminAuditLog,
  SystemErrorRecord,
  User,
  Showcase,
  Store,
  StoreBranch,
  StoreMember,
  StoreInvitation,
  AdminStoreAssignment,
  StoreVerificationRequest,
  VerificationSettings,
  StoreCategory,
  Product,
  Cart,
  CartItem,
  MediaAsset,
  MediaVariant,
  StoreStory,
  PostEngagement,
  PostLike,
  SubscriptionPlan,
  UserSubscription,
  RenewalNotice,
  BoostCoin,
  BoostTransaction,
  BoostCampaign,
  BoostCampaignPerformance,
  BoostSetting,
  StoreSeo,
  ProductSeo,
  ShowcaseSeo,
  SeoRedirect,
  SeoSettings,
  MediaProcessingOutbox,
  EngagementFlushReceipt,
];
