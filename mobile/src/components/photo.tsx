import { type ReactNode, useState } from "react";
import { Image, type StyleProp, View, type ViewStyle } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";

import archway from "../../assets/photos/archway.webp";
import columns from "../../assets/photos/columns.webp";
import lecturer from "../../assets/photos/lecturer.webp";
import library from "../../assets/photos/library.webp";
import { useColors } from "@/lib/theme";

/** Photographs from Unsplash, under its free licence, with their size and the part that matters most. The README names who took them. */
const photos = {
  archway: { source: archway, width: 720, height: 540, x: 0.42, y: 0.6 },
  lecturer: { source: lecturer, width: 720, height: 480, x: 0.82, y: 0.5 },
  columns: { source: columns, width: 720, height: 480, x: 0.62, y: 0.5 },
  library: { source: library, width: 720, height: 481, x: 0.5, y: 0.6 },
};
export type PhotoName = keyof typeof photos;

/** A photograph that fills its frame, keeping the part that matters in view. A new one fades in over the last. */
export const Photo = ({ name, style, children }: { name: PhotoName; style?: StyleProp<ViewStyle>; children?: ReactNode }) => {
  const colors = useColors();
  const [frame, setFrame] = useState({ width: 0, height: 0 });
  const { source, width, height, x, y } = photos[name];
  const scale = Math.max(frame.width / width, frame.height / height);
  return (
    <View
      onLayout={({ nativeEvent: { layout } }) => setFrame({ width: layout.width, height: layout.height })}
      style={[{ overflow: "hidden", backgroundColor: colors.bar }, style]}
    >
      {frame.width > 0 && (
        <Animated.View key={name} entering={FadeIn.duration(320)} exiting={FadeOut.duration(320)} style={{ position: "absolute", left: (frame.width - width * scale) * x, top: (frame.height - height * scale) * y }}>
          <Image accessible={false} source={source} resizeMode="cover" style={{ width: width * scale, height: height * scale }} />
        </Animated.View>
      )}
      {children}
    </View>
  );
};
