import { useId, type ReactNode } from 'react';
import type { ComboLabelVariant } from '../../lib/design.ts';
import './combo-labels.css';

export interface ComboLabelProps {
  /** Whole percentage shown in the sticker; malformed values fall back safely. */
  percent: number;
  /** Sizing hook supplied by the storefront (cards, hero, section headings). */
  className?: string;
}

const labelNames: Record<ComboLabelVariant, string> = {
  blob: 'Combo offer',
  diamond: 'Combo offer',
  stack: 'Combo offer',
  split: 'Combo offer, limited time',
  frame: 'Combo offer',
  circle: 'Combo offer',
};

export function comboLabelPercent(percent: number): number {
  const value = Math.round(percent);
  return Number.isFinite(value) ? Math.min(99, Math.max(1, value)) : 1;
}

/**
 * Shared accessibility and sizing shell. Each of the six stickers owns its
 * illustration; this only gives the SVG the same sticker border, shadow, focus
 * and screen-reader contract as the rest of the pack.
 */
export function ComboLabelShell({
  variant,
  percent,
  className,
  children,
}: {
  variant: ComboLabelVariant;
  percent: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={`combo-label combo-label--${variant}${className ? ` ${className}` : ''}`}
      role="img"
      aria-label={`${labelNames[variant]}, ${percent}% off`}
    >
      {children}
    </span>
  );
}

/** A unique filter id, so every sticker on a page keeps its own outline. */
export function useComboLabelId(prefix: string): string {
  return `combo-${prefix}-${useId().replace(/[^a-zA-Z0-9_-]/gu, '')}`;
}

/** The sticker outline shared by the irregular label shapes. */
export function ComboLabelOutline({
  id,
  radius = 3.2,
}: {
  id: string;
  radius?: number;
}) {
  return (
    <filter
      id={id}
      x="-12%"
      y="-12%"
      width="124%"
      height="124%"
      colorInterpolationFilters="sRGB"
    >
      <feMorphology
        in="SourceAlpha"
        operator="dilate"
        radius={radius}
        result="expanded"
      />
      <feFlood floodColor="var(--combo-paper, #ffffff)" result="white" />
      <feComposite in="white" in2="expanded" operator="in" result="outline" />
      <feMerge>
        <feMergeNode in="outline" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
  );
}

export function ComboLabelStar({
  cx,
  cy,
  radius,
  fill = 'var(--combo-highlight, #ffc21a)',
}: {
  cx: number;
  cy: number;
  radius: number;
  fill?: string;
}) {
  const points = Array.from({ length: 10 }, (_, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI) / 5;
    const length = index % 2 === 0 ? radius : radius * 0.44;
    return `${(cx + Math.cos(angle) * length).toFixed(2)},${(cy + Math.sin(angle) * length).toFixed(2)}`;
  }).join(' ');
  return <polygon points={points} fill={fill} />;
}
