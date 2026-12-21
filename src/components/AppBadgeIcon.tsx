import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, StyleSheet, View } from 'react-native';

interface AppBadgeIconProps {
  iconName: string;
  color: string;
  iconUri?: string | null;
  size?: number;
  iconSize?: number;
  borderRadius?: number;
}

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
});
