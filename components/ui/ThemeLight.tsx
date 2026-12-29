// A theme's two lights, painted over its ground. `fade` paints ground and light
// together, dissolving toward the bottom: the status-bar scrim uses it so the
// strip matches the background behind it exactly.
import { Theme } from "@/lib/ui/theme";
import React from "react";
import Svg, { Defs, G, LinearGradient, Mask, RadialGradient, Rect, Stop } from "react-native-svg";

interface Props {
  theme: Theme;
  /** The full area the lights are placed in. */
  width: number;
  height: number;
  /** False leaves the plain ground. */
  lit?: boolean;
  /** Paint only this many points from the top, fading out. */
  fade?: number;
}

function ThemeLight({ theme, width, height, lit = true, fade }: Props) {
  const lights = lit ? theme.light : [];
  const art = (
    <>
      {fade !== undefined ? <Rect width={width} height={height} fill={theme.colors.background} /> : null}
      {lights.map((_, i) => (
        <Rect key={i} width={width} height={height} fill={`url(#light${i})`} />
      ))}
    </>
  );
  return (
    <Svg width={width} height={fade ?? height} pointerEvents="none" style={{ position: "absolute", top: 0, left: 0 }}>
      <Defs>
        {lights.map((l, i) => (
          <RadialGradient key={i} id={`light${i}`} gradientUnits="userSpaceOnUse" cx={l.x * width} cy={l.y * height} r={l.r * width}>
            <Stop offset={0} stopColor={l.color} stopOpacity={l.opacity} />
            <Stop offset={0.5} stopColor={l.color} stopOpacity={l.opacity * 0.36} />
            <Stop offset={1} stopColor={l.color} stopOpacity={0} />
          </RadialGradient>
        ))}
        {fade !== undefined ? (
          <>
            <LinearGradient id="fade" x1={0} y1={0} x2={0} y2={1}>
              <Stop offset={0.7} stopColor="white" stopOpacity={1} />
              <Stop offset={1} stopColor="white" stopOpacity={0} />
            </LinearGradient>
            <Mask id="top">
              <Rect width={width} height={fade} fill="url(#fade)" />
            </Mask>
          </>
        ) : null}
      </Defs>
      {fade !== undefined ? <G mask="url(#top)">{art}</G> : art}
    </Svg>
  );
}

export default React.memo(ThemeLight);
