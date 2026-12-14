import {
  ComboLabelShell,
  comboLabelPercent,
  type ComboLabelProps,
} from './ComboLabelShell';

/**
 * Reference label 4: an orange COMBO pill, a navy "Offer" strip with
 * LIMITED TIME beneath it, and a tilted yellow percentage bursting out of the
 * right edge.
 */
export function ComboOfferSplit({ percent, className }: ComboLabelProps) {
  const value = comboLabelPercent(percent);
  return (
    <ComboLabelShell variant="split" percent={value} className={className}>
      <svg viewBox="0 0 320 190" aria-hidden="true" focusable="false">
        <rect
          x="12"
          y="8"
          width="194"
          height="50"
          rx="19"
          fill="var(--combo-accent, #f8741c)"
          stroke="var(--combo-paper, #ffffff)"
          strokeWidth="4"
        />
        <text
          x="109"
          y="43"
          textAnchor="middle"
          fontSize="33"
          fill="var(--combo-paper, #ffffff)"
          letterSpacing="-0.05em"
        >
          COMBO
        </text>
        <rect
          x="8"
          y="62"
          width="198"
          height="56"
          rx="20"
          fill="var(--combo-ink, #171821)"
          stroke="var(--combo-paper, #ffffff)"
          strokeWidth="4"
        />
        <text
          x="84"
          y="103"
          textAnchor="middle"
          fontSize="43"
          fill="var(--combo-paper, #ffffff)"
          letterSpacing="-0.05em"
        >
          Offer
        </text>
        <text
          x="83"
          y="150"
          textAnchor="middle"
          fontSize="16.5"
          fill="var(--combo-ink, #171821)"
          letterSpacing="0.04em"
        >
          LIMITED TIME
        </text>
        <g transform="rotate(-7 224 119)">
          <text
            x="224"
            y="131"
            textAnchor="middle"
            fontSize="68"
            fontStyle="italic"
            fill="var(--combo-paper, #ffffff)"
            stroke="var(--combo-paper, #ffffff)"
            strokeWidth="22"
            strokeLinejoin="round"
            paintOrder="stroke"
            letterSpacing="-0.07em"
          >
            {value}%
          </text>
          <text
            x="224"
            y="126"
            textAnchor="middle"
            fontSize="68"
            fontStyle="italic"
            fill="var(--combo-highlight, #ffc21a)"
            stroke="var(--combo-accent, #f8741c)"
            strokeWidth="10"
            strokeLinejoin="round"
            paintOrder="stroke"
            letterSpacing="-0.07em"
          >
            {value}%
          </text>
        </g>
      </svg>
    </ComboLabelShell>
  );
}
