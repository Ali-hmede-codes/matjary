import type { ComponentType } from 'react';
import type { ComboLabelVariant } from '../../lib/design.ts';
import type { ComboLabelProps } from './ComboLabelShell';
import { ComboOfferBlob } from './ComboOfferBlob';
import { ComboOfferCircle } from './ComboOfferCircle';
import { ComboOfferDiamond } from './ComboOfferDiamond';
import { ComboOfferFrame } from './ComboOfferFrame';
import { ComboOfferSplit } from './ComboOfferSplit';
import { ComboOfferStack } from './ComboOfferStack';

export const comboOfferDesigns: Record<
  ComboLabelVariant,
  ComponentType<ComboLabelProps>
> = {
  blob: ComboOfferBlob,
  diamond: ComboOfferDiamond,
  stack: ComboOfferStack,
  split: ComboOfferSplit,
  frame: ComboOfferFrame,
  circle: ComboOfferCircle,
};

/** Render the pack design selected for a category. */
export function ComboOfferLabel({
  variant,
  ...props
}: ComboLabelProps & { variant: ComboLabelVariant }) {
  const Design = comboOfferDesigns[variant];
  return <Design {...props} />;
}
