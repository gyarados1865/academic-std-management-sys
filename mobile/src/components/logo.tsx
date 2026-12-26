import { emblem, logo } from "@shared/logo";
import { View } from "react-native";
import Svg, { Circle, G, Path } from "react-native-svg";

import { useColors } from "@/lib/theme";
import { Text } from "./text";

const { centre } = logo;

/** The whole logo with its words. */
export const Logo = ({ width = 200 }: { width?: number }) => {
  const colors = useColors();
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="School Management System">
      <Svg viewBox={logo.box} width={width} height={width}>
        <Circle cx={centre} cy={centre} r={logo.rings[0]!.r} fill={colors.card} />
        {logo.rings.map(({ r, width: thickness, dash }) => (
          <Circle key={r} cx={centre} cy={centre} r={r} fill="none" stroke={colors.text} strokeWidth={thickness} strokeDasharray={dash?.split(" ")} />
        ))}
        <Path d={logo.words} fillRule="evenodd" fill={colors.text} />
        <Path d={logo.sparks} fillRule="evenodd" fill={colors.logo[1]} />
        <Path d={logo.drawing} fillRule="evenodd" fill={colors.text} />
        {logo.covers.map((d, index) => (
          <Path key={d} d={d} fill={colors.logo[index]} />
        ))}
        <Path d={logo.land} fill={colors.logo[2]} />
      </Svg>
    </View>
  );
};

/** The logo without words or fine lines, for headers. */
export const Emblem = ({ size }: { size: number }) => {
  const colors = useColors();
  return (
    <Svg viewBox={logo.box} width={size} height={size}>
      <Circle cx={centre} cy={centre} r={emblem.ring.r} fill={colors.card} stroke={colors.text} strokeWidth={emblem.ring.width} />
      <G transform={emblem.transform}>
        {emblem.covers.map((d, index) => (
          <Path key={d} d={d} fill={colors.logo[index]} />
        ))}
        <Path d={logo.land} fill={colors.logo[2]} />
        <G fill="none" stroke={colors.text} strokeWidth={emblem.line} strokeLinejoin="round" strokeLinecap="round">
          <Path d={emblem.globe} />
          <Path d={emblem.book} fill={colors.card} />
          <Path d={emblem.lines} />
        </G>
      </G>
    </Svg>
  );
};

/** The logo beside the name. */
export const Brand = ({ size = 40 }: { size?: number }) => (
  <View accessible accessibilityLabel="SMS, school management system" style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
    <Emblem size={size} />
    <Text medium size="lg">
      SMS
    </Text>
  </View>
);
