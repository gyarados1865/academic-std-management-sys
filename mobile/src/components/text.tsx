import { Text as NativeText, type TextProps as NativeTextProps } from "react-native";

import { type Colors, useColors } from "@/lib/theme";

const sizes = { xs: [12, 16], sm: [13, 18], md: [15, 22], lg: [17, 24], xl: [24, 30], stat: [28, 34] } as const;

export type TextProps = NativeTextProps & {
  size?: keyof typeof sizes;
  tone?: keyof Pick<Colors, "text" | "text2" | "muted" | "danger" | "good" | "accentText" | "onAccent">;
  medium?: boolean;
  mono?: boolean;
};

export const fonts = { sans: "PlexSans", sansMedium: "PlexSansMedium", mono: "PlexMono" };

export const Text = ({ size = "md", tone = "text", medium, mono, style, ...props }: TextProps) => {
  const colors = useColors();
  const [fontSize, lineHeight] = sizes[size];
  return (
    <NativeText
      {...props}
      style={[
        { fontSize, lineHeight, color: colors[tone], fontFamily: mono ? fonts.mono : medium ? fonts.sansMedium : fonts.sans },
        mono && { fontVariant: ["tabular-nums"] },
        style,
      ]}
    />
  );
};
