import {
  ComboLabelOutline,
  ComboLabelShell,
  comboLabelPercent,
  useComboLabelId,
  type ComboLabelProps,
} from './ComboLabelShell';

/**
 * Reference label 1: stacked orange "COMBO / OFFER" blocks, a heavy yellow
 * percentage and an orange "OFF" pill at the bottom.
 */
export function ComboOfferBlob({ percent, className }: ComboLabelProps) {
  const value = comboLabelPercent(percent);
  const outline = useComboLabelId('blob-outline');
  return (
    <ComboLabelShell variant="blob" percent={value} className={className}>
      <svg viewBox="0 0 260 246" aria-hidden="true" focusable="false">
        <defs>
          <ComboLabelOutline id={outline} radius={4} />
        </defs>
        <g filter={`url(#${outline})`}>
          <rect
            x="10"
            y="10"
            width="240"
            height="88"
            rx="34"
            fill="var(--combo-accent, #f8741c)"
          />
          <rect
            x="18"
            y="56"
            width="224"
            height="94"
            rx="34"
            fill="var(--combo-accent, #f8741c)"
          />
        </g>
        <text
          x="130"
          y="78"
          textAnchor="middle"
          fontSize="50"
          fill="var(--combo-paper, #ffffff)"
          letterSpacing="-0.05em"
        >
          COMBO
        </text>
        <text
          x="130"
          y="129"
          textAnchor="middle"
          fontSize="51"
          fill="var(--combo-paper, #ffffff)"
          letterSpacing="-0.05em"
        >
          OFFER
        </text>
        <text
          x="128"
          y="193"
          textAnchor="middle"
          fontSize="76"
          fontStyle="italic"
          fill="var(--combo-highlight, #ffc21a)"
          stroke="var(--combo-ink, #171821)"
          strokeWidth="14"
          strokeLinejoin="round"
          paintOrder="stroke"
          letterSpacing="-0.06em"
        >
          {value}%
        </text>
        <rect
          x="77"
          y="194"
          width="110"
          height="45"
          rx="22.5"
          fill="var(--combo-accent, #f8741c)"
          stroke="var(--combo-paper, #ffffff)"
          strokeWidth="4.5"
        />
        <text
          x="132"
          y="227"
          textAnchor="middle"
          fontSize="29"
          fill="var(--combo-paper, #ffffff)"
          letterSpacing="0.04em"
        >
          OFF
        </text>
      </svg>
    </ComboLabelShell>
  );
}
