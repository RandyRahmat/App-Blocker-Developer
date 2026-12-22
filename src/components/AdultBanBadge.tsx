import Svg, { Circle, Line, Text as SvgText } from 'react-native-svg';
import { useTheme } from '../context/ThemeContext';

interface AdultBanBadgeProps {
  active: boolean;
  small?: boolean;
  inactiveHaloColor?: string;
}

/**
 * Crisp vector "No 18+" prohibition badge sized to match 18px (Settings) / 16px (Rules) Ionicons.
 */
export function AdultBanBadge({
  active,
  small = false,
  inactiveHaloColor,
}: AdultBanBadgeProps) {
  const { colors } = useTheme();
  const fg = active ? colors.primary : colors.textMuted;
  const halo = active ? colors.primaryLight : (inactiveHaloColor ?? colors.surface);
  const size = small ? 18 : 20;

  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      <Circle
        cx="16"
        cy="16"
        r="13.5"
        stroke={fg}
        strokeWidth="2.1"
        fill="none"
      />
      <Line
        x1="6.4"
        y1="25.6"
        x2="25.6"
        y2="6.4"
        stroke={fg}
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <SvgText
        x="16"
        y="20.4"
        textAnchor="middle"
        fontSize="12.6"
        fontWeight="800"
        fill={halo}
        stroke={halo}
        strokeWidth="3.4"
        strokeLinejoin="round"
      >
        18+
      </SvgText>
      <SvgText
        x="16"
        y="20.4"
        textAnchor="middle"
        fontSize="12.6"
        fontWeight="800"
        fill={fg}
      >
        18+
      </SvgText>
    </Svg>
  );
}
