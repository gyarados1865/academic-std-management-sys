import { useId } from "react";
import { StyleSheet } from "react-native";
import Svg, { Defs, Ellipse, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";

/** A light: where its middle is and how far it reaches, in percent of the surface. */
export type Light = { x: number; y: number; reachX: number; reachY: number; color: string };

/** A coloured surface with soft lights on it, stretched over whatever it lies behind. */
export const Glow = ({ stops, lights = [] }: { /** From top to bottom. */ stops: string[]; lights?: Light[] }) => {
  const id = useId().replace(/\W/g, "");
  return (
    <Svg pointerEvents="none" viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%" style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          {stops.map((color, index) => (
            <Stop key={index} offset={stops.length > 1 ? index / (stops.length - 1) : 0} stopColor={color} />
          ))}
        </LinearGradient>
        {lights.map(({ color }, index) => (
          <RadialGradient key={index} id={`${id}${index}`} cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor={color} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        ))}
      </Defs>
      <Rect width="100" height="100" fill={`url(#${id})`} />
      {lights.map(({ x, y, reachX, reachY }, index) => (
        <Ellipse key={index} cx={x} cy={y} rx={reachX} ry={reachY} fill={`url(#${id}${index})`} />
      ))}
    </Svg>
  );
};

/** The vermilion used for the one thing to press or the one bar that is chosen. */
export const hotFill = ["#ff8a4a", "#d93a16"];

/** Darkens the top of a photograph, so the clock and the battery stay readable. */
export const Shade = ({ height }: { height: number }) => (
  <Svg pointerEvents="none" width="100%" height={height} style={{ position: "absolute", top: 0, left: 0 }}>
    <Defs>
      <LinearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#000000" stopOpacity={0.5} />
        <Stop offset="1" stopColor="#000000" stopOpacity={0} />
      </LinearGradient>
    </Defs>
    <Rect width="100%" height="100%" fill="url(#shade)" />
  </Svg>
);
