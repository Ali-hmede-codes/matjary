import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class ProductOptionValueDto {
  @IsString()
  @Length(1, 80)
  label!: string;

  // Optional price for this value alone. In a single-choice group it replaces
  // the product's base price (at most one such group); in a multiple-choice
  // group it is added to the price of every pick.
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(Number.MAX_SAFE_INTEGER)
  priceCents?: number | null;
}

// Mirrors the JSON shape stored on Product.options. The service still trims
// and de-duplicates so hand-made requests follow the same limits.
export class ProductOptionGroupDto {
  @IsString()
  @Length(1, 60)
  name!: string;

  // True allows the shopper to pick several values; every priced pick adds up.
  @IsOptional()
  @IsBoolean()
  multiple?: boolean;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(25)
  @ValidateNested({ each: true })
  @Type(() => ProductOptionValueDto)
  values!: ProductOptionValueDto[];
}
