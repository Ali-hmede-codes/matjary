import {
  ComboLabelOutline,
  ComboLabelShell,
  comboLabelPercent,
  useComboLabelId,
  type ComboLabelProps,
} from './ComboLabelShell';

/**
 * Reference label 2: a navy diamond sticker with a yellow COMBO ribbon,
 * white OFFER and percentage, and the orange OFF line.
 */
export function ComboOfferDiamond({ percent, className }: ComboLabelProps) {
  const value = comboLabelPercent(percent);
  const outline = useComboLabelId('diamond-outline');
  return (
    <ComboLabelShell variant="diamond" percent={value} className={className}>
      <svg viewBox="0 0 240 248" aria-hidden="true" focusable="false">
        <defs>
          <ComboLabelOutline id={outline} radius={3.4} />
        </defs>
        <g filter={`url(#${outline})`}>
          <path
            d="M103 24 Q120 6 137 24 L223 107 Q236 120 223 133 L137 224 Q120 241 103 224 L17 133 Q4 120 17 107 Z"
            fill="var(--combo-ink, #171821)"
          />
          <path
            d="M120 38 L210 116 L123 218 L30 116 Z"
            fill="none"
            stroke="var(--combo-paper, #ffffff)"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <rect
            x="2"
            y="52"
            width="236"
            height="50"
            rx="17"
            fill="var(--combo-ink, #171821)"
          />
        </g>
        <text
          x="120"
          y="91"
          textAnchor="middle"
          fontSize="41"
          fill="var(--combo-highlight, #ffc21a)"
          stroke="var(--combo-ink, #171821)"
          strokeWidth="6"
          strokeLinejoin="round"
          paintOrder="stroke"
          letterSpacing="-0.05em"
        >
          COMBO
        </text>
        <text
          x="120"
          y="131"
          textAnchor="middle"
          fontSize="38"
          fill="var(--combo-paper, #ffffff)"
          letterSpacing="-0.03em"
        >
          OFFER
        </text>
        <text
          x="120"
          y="166"
          textAnchor="middle"
          fontSize="38"
          fill="var(--combo-paper, #ffffff)"
          letterSpacing="-0.03em"
        >
          {value}%
        </text>
        <text
          x="120"
          y="192"
          textAnchor="middle"
          fontSize="23"
          fill="var(--combo-accent, #f8741c)"
          letterSpacing="0.02em"
        >
          OFF
        </text>
      </svg>
    </ComboLabelShell>
  );
}
