import {
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { StoreCategory } from '@app/database';

// Category pictures upload through the media pipeline now. The API stores the
// processed variant key and never trusts a client-supplied URL for uploads.
// Legacy `imageUrl` links stay accepted so existing rows and older clients keep
// working; the owner console no longer offers them. An empty value clears the
// picture, exactly like null.
const trimmed = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value,
  );

const urlShape = () =>
  IsUrl({
    protocols: ['http', 'https'],
    require_protocol: true,
    require_tld: false,
    disallow_auth: true,
  });

export class CreateCategoryDto {
  @IsString()
  @Length(1, 100)
  name!: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(4294967295)
  sortOrder?: number;

  // Uploaded picture: a READY media variant key owned by this shop.
  @trimmed()
  @IsOptional()
  @IsString()
  @MaxLength(512)
  imageKey?: string | null;

  @trimmed()
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  @urlShape()
  imageUrl?: string | null;
}

export class UpdateCategoryDto {
  @IsOptional()
  @IsString()
  @Length(1, 100)
  name?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(4294967295)
  sortOrder?: number;

  @trimmed()
  @IsOptional()
  @IsString()
  @MaxLength(512)
  imageKey?: string | null;

  @trimmed()
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  @urlShape()
  imageUrl?: string | null;
}

export class MoveCategoryDto {
  // Zero-based place in the owner's ordered list. Setting it exchanges this
  // category with the one already holding that place, so every other number
  // stays where the owner put it.
  @IsInt()
  @Min(0)
  @Max(4294967295)
  position!: number;
}

export class CategoryResponseDto {
  id!: string;
  name!: string;
  sortOrder!: number;
  // Uploaded picture: a processed variant key the storefront resolves to a
  // media URL. Null falls back to the legacy link, then the typographic card.
  imageKey!: string | null;
  // Legacy direct link for cards created before uploads existed.
  imageUrl!: string | null;
  // Present for owners: every product row that still references the category.
  productCount?: number;

  static fromEntity(
    category: StoreCategory,
    productCount?: number,
  ): CategoryResponseDto {
    const dto = new CategoryResponseDto();
    dto.id = category.id;
    dto.name = category.name;
    dto.sortOrder = category.sortOrder;
    dto.imageKey = category.imageKey ?? null;
    dto.imageUrl = category.imageUrl ?? null;
    dto.productCount = productCount;
    return dto;
  }
}

export class CategoryListResponseDto {
  items!: CategoryResponseDto[];
  total!: number;
  // Owner view only; null means unlimited.
  limit?: number | null;
  // Public view: active products without an owner-defined category. The
  // storefront lists them under a final "More items" section.
  uncategorized?: number;
}
