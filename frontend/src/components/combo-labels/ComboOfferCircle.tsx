import {
  ComboLabelShell,
  ComboLabelStar,
  comboLabelPercent,
  type ComboLabelProps,
} from './ComboLabelShell';

/**
 * Reference label 6: the navy round sticker with orange rings, three stars
 * and the stacked COMBO / OFFER / percentage / OFF lock-up.
 */
export function ComboOfferCircle({ percent, className }: ComboLabelProps) {
  const value = comboLabelPercent(percent);
  return (
    <ComboLabelShell variant="circle" percent={value} className={className}>
      <svg viewBox="0 0 220 220" aria-hidden="true" focusable="false">
        <circle cx="110" cy="110" r="108" fill="var(--combo-paper, #ffffff)" />
        <circle cx="110" cy="110" r="102" fill="var(--combo-ink, #171821)" />
        <circle
          cx="110"
          cy="110"
          r="86"
          fill="none"
          stroke="var(--combo-accent, #f8741c)"
          strokeWidth="5"
        />
        <ComboLabelStar cx={83} cy={42} radius={7} />
        <ComboLabelStar cx={110} cy={35} radius={8} />
        <ComboLabelStar cx={137} cy={42} radius={7} />
        <text
          x="110"
          y="72"
          textAnchor="middle"
          fontSize="25"
          fill="var(--combo-paper, #ffffff)"
          letterSpacing="-0.03em"
        >
          COMBO
        </text>
        <text
          x="110"
          y="104"
          textAnchor="middle"
          fontSize="40"
          fill="var(--combo-highlight, #ffc21a)"
          letterSpacing="-0.05em"
        >
          OFFER
        </text>
        <text
          x="110"
          y="145"
          textAnchor="middle"
          fontSize="52"
          fill="var(--combo-paper, #ffffff)"
          letterSpacing="-0.06em"
        >
          {value}%
        </text>
        <text
          x="110"
          y="177"
          textAnchor="middle"
          fontSize="28"
          fill="var(--combo-accent, #f8741c)"
          letterSpacing="0.02em"
        >
          OFF
        </text>
      </svg>
    </ComboLabelShell>
  );
}
