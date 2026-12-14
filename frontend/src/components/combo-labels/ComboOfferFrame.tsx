import {
  ComboLabelShell,
  ComboLabelStar,
  comboLabelPercent,
  type ComboLabelProps,
} from './ComboLabelShell';

/**
 * Reference label 5: the (mostly) square orange tile. COMBO sits at the top
 * and bottom, the big white percentage owns the centre, and a yellow tile
 * carries the percent sign beside OFF.
 */
export function ComboOfferFrame({ percent, className }: ComboLabelProps) {
  const value = comboLabelPercent(percent);
  const singleDigit = value < 10;
  return (
    <ComboLabelShell variant="frame" percent={value} className={className}>
      <svg viewBox="0 0 200 228" aria-hidden="true" focusable="false">
        <rect
          x="2"
          y="2"
          width="196"
          height="224"
          rx="35"
          fill="var(--combo-paper, #ffffff)"
        />
        <rect
          x="5"
          y="5"
          width="190"
          height="218"
          rx="31"
          fill="var(--combo-ink, #171821)"
        />
        <rect
          x="11"
          y="11"
          width="178"
          height="206"
          rx="26"
          fill="var(--combo-accent, #f8741c)"
        />
        <text
          x="100"
          y="52"
          textAnchor="middle"
          fontSize="41"
          fill="var(--combo-highlight, #ffc21a)"
          stroke="var(--combo-highlight, #ffc21a)"
          strokeWidth="1.5"
          strokeLinejoin="round"
          paintOrder="stroke"
          letterSpacing="-0.05em"
        >
          COMBO
        </text>
        <text
          x={singleDigit ? 66 : 99}
          y="129"
          textAnchor="middle"
          fontSize="96"
          fill="var(--combo-paper, #ffffff)"
          stroke="var(--combo-paper, #ffffff)"
          strokeWidth="2.5"
          strokeLinejoin="round"
          paintOrder="stroke"
          textLength={singleDigit ? 76 : 146}
          lengthAdjust="spacingAndGlyphs"
        >
          {value}
        </text>
        <rect
          x="110"
          y="124"
          width="55"
          height="48"
          rx="5"
          fill="var(--combo-highlight, #ffc21a)"
        />
        <text
          x="137.5"
          y="165"
          textAnchor="middle"
          fontSize="48"
          fill="var(--combo-ink, #171821)"
          stroke="var(--combo-ink, #171821)"
          strokeWidth="2"
          strokeLinejoin="round"
          paintOrder="stroke"
          letterSpacing="-0.04em"
        >
          %
        </text>
        <ComboLabelStar
          cx={24}
          cy={152}
          radius={3.5}
          fill="var(--combo-paper, #ffffff)"
        />
        <text
          x="71"
          y="163"
          textAnchor="middle"
          fontSize="32.5"
          fill="var(--combo-paper, #ffffff)"
          stroke="var(--combo-paper, #ffffff)"
          strokeWidth="1.2"
          strokeLinejoin="round"
          paintOrder="stroke"
          letterSpacing="-0.02em"
        >
          OFF
        </text>
        <ComboLabelStar
          cx={177}
          cy={152}
          radius={3.5}
          fill="var(--combo-paper, #ffffff)"
        />
        <text
          x="100"
          y="207"
          textAnchor="middle"
          fontSize="41"
          fill="var(--combo-highlight, #ffc21a)"
          stroke="var(--combo-highlight, #ffc21a)"
          strokeWidth="1.5"
          strokeLinejoin="round"
          paintOrder="stroke"
          letterSpacing="-0.05em"
        >
          COMBO
        </text>
      </svg>
    </ComboLabelShell>
  );
}
