import { logo } from "@shared/logo";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { useColors } from "@/lib/theme";
import { Text } from "./text";

const Shapes = () => {
  const colors = useColors();
  return (
    <>
      <Path d={logo.cap} fill={colors.accentText} />
      {logo.branches.map((transform) => (
        <Path key={transform} d={logo.branch} transform={transform} fill={colors.gold} />
      ))}
    </>
  );
};

/** The whole logo with its words. */
export const Logo = ({ width = 200 }: { width?: number }) => {
  const colors = useColors();
  const [, , across, down] = logo.fullBox.split(" ").map(Number);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Student Management System">
      <Svg viewBox={logo.fullBox} width={width} height={(width * down!) / across!}>
        <Shapes />
        <Path d={logo.words} fillRule="evenodd" fill={colors.accentText} />
      </Svg>
    </View>
  );
};

/** Cap and wreath beside the name. */
export const Brand = ({ size = 36 }: { size?: number }) => (
  <View accessible accessibilityLabel="SMS, student management system" style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
    <Svg viewBox={logo.emblemBox} width={size} height={size}>
      <Shapes />
    </Svg>
    <Text medium size="lg">
      SMS
    </Text>
  </View>
);
