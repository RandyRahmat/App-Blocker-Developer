import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, StyleSheet, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

interface AppBadgeIconProps {
  iconName: string;
  color: string;
  iconUri?: string | null;
  size?: number;
  iconSize?: number;
  borderRadius?: number;
}

const TIKTOK_NOTE_PATH =
  'M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.27 6.27 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.73a8.19 8.19 0 0 0 4.76 1.52V6.8a4.85 4.85 0 0 1-1-.11z';

export function AppBadgeIcon({
  iconName,
  color,
  iconUri,
  size = 40,
  iconSize,
  borderRadius,
}: AppBadgeIconProps) {
  const radius = borderRadius ?? Math.round(size * 0.275);
  const glyphSize = iconSize ?? Math.round(size * 0.5);

  if (iconUri) {
    return (
      <Image
        source={{ uri: iconUri }}
        style={{ width: size, height: size, borderRadius: radius }}
      />
    );
  }

  if (iconName === 'logo-tiktok') {
    const svgSize = Math.round(glyphSize * 1.05);
    return (
      <View
        style={[
          styles.badge,
          styles.tiktokBadge,
          { width: size, height: size, borderRadius: radius },
        ]}
      >
        <Svg width={svgSize} height={svgSize} viewBox="0 0 24 24">
          <G transform="translate(-1.05, -0.85)">
            <Path d={TIKTOK_NOTE_PATH} fill="#25F4EE" />
          </G>
          <G transform="translate(1.05, 0.85)">
            <Path d={TIKTOK_NOTE_PATH} fill="#FE2C55" />
          </G>
          <Path d={TIKTOK_NOTE_PATH} fill="#FFFFFF" />
        </Svg>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.badge,
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: `${color}1F`,
        },
      ]}
    >
      <Ionicons
        name={(iconName as keyof typeof Ionicons.glyphMap) || 'apps-outline'}
        size={glyphSize}
        color={color}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  tiktokBadge: {
    backgroundColor: '#090B0E',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
});
