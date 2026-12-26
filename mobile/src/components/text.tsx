import { Text as NativeText, type TextProps as NativeTextProps } from "react-native";

import { type Colors, useColors } from "@/lib/theme";

/** Size, line height, and tighter letters as they grow. */
const sizes = { xs: [12, 16, 0], sm: [13, 18, 0], md: [15, 22, -0.1], lg: [17, 24, -0.25], xl: [27, 33, -0.8], stat: [31, 37, -1.1], hero: [52, 58, -1.9] } as const;

export type TextProps = NativeTextProps & {
  size?: keyof typeof sizes;
  tone?: keyof Pick<Colors, "text" | "text2" | "muted" | "danger" | "good" | "accentText" | "onAccent">;
  medium?: boolean;
  /** Digits of equal width, so columns of numbers line up. */
  tnum?: boolean;
};

export const fonts = { sans: "Geist", sansMedium: "GeistMedium", sansSemibold: "GeistSemibold" };

export const Text = ({ size = "md", tone = "text", medium, tnum, style, ...props }: TextProps) => {
  const colors = useColors();
  const [fontSize, lineHeight, letterSpacing] = sizes[size];
  return (
    <NativeText
      {...props}
      style={[{ fontSize, lineHeight, letterSpacing, color: colors[tone], fontFamily: medium ? fonts.sansMedium : fonts.sans }, tnum && { fontVariant: ["tabular-nums"] }, style]}
    />
  );
};
