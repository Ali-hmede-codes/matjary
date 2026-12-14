import {
  ComboLabelShell,
  comboLabelPercent,
  type ComboLabelProps,
} from './ComboLabelShell';

/**
 * Reference label 3: two orange header pills over an extruded yellow
 * percentage, with an orange OFF pill tucked into the lower corner.
 */
export function ComboOfferStack({ percent, className }: ComboLabelProps) {
  const value = comboLabelPercent(percent);
  return (
    <ComboLabelShell variant="stack" percent={value} className={className}>
      <svg viewBox="0 0 300 214" aria-hidden="true" focusable="false">
        <rect
          x="21"
          y="8"
          width="120"
          height="48"
          rx="18"
          fill="var(--combo-accent, #f8741c)"
          stroke="var(--combo-paper, #ffffff)"
          strokeWidth="4"
        />
        <rect
          x="159"
          y="8"
          width="120"
          height="48"
          rx="18"
          fill="var(--combo-accent, #f8741c)"
          stroke="var(--combo-paper, #ffffff)"
          strokeWidth="4"
        />
        <text
          x="81"
          y="41"
          textAnchor="middle"
          fontSize="27"
          fill="var(--combo-paper, #ffffff)"
          letterSpacing="-0.04em"
        >
          COMBO
        </text>
        <text
          x="219"
          y="41"
          textAnchor="middle"
          fontSize="27"
          fill="var(--combo-paper, #ffffff)"
          letterSpacing="-0.04em"
        >
          OFFER
        </text>
        <text
          x="150"
          y="156"
          textAnchor="middle"
          fontSize="98"
          fontStyle="italic"
          fill="var(--combo-ink, #171821)"
          stroke="var(--combo-ink, #171821)"
          strokeWidth="22"
          strokeLinejoin="round"
          paintOrder="stroke"
          letterSpacing="-0.07em"
        >
          {value}%
        </text>
        <text
          x="150"
          y="147"
          textAnchor="middle"
          fontSize="98"
          fontStyle="italic"
          fill="var(--combo-highlight, #ffc21a)"
          stroke="var(--combo-ink, #171821)"
          strokeWidth="14"
          strokeLinejoin="round"
          paintOrder="stroke"
          letterSpacing="-0.07em"
        >
          {value}%
        </text>
        <rect
          x="178"
          y="155"
          width="104"
          height="50"
          rx="23"
          fill="var(--combo-accent, #f8741c)"
          stroke="var(--combo-paper, #ffffff)"
          strokeWidth="4.5"
        />
        <text
          x="230"
          y="190"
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
