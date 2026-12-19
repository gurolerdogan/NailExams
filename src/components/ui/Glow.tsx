import React, { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

export type GlowTone = 'start' | 'warm' | 'growing' | 'ready';

/** [top left, top right]. Never red: a low % is a start, not a warning. */
const TONES: Record<GlowTone, [string, string]> = {
  start: ['#FFE3AC', '#DDECC4'],
  warm: ['#FFCF8A', '#FFE9A8'],
  growing: ['#FFD98E', '#B5DE7C'],
  ready: ['#BFE38F', '#86D9BB'],
};

/** The colour at the top of Ready and a paper follows how ready the student is. */
export function glowFor(percent: number | null | undefined): GlowTone {
  if (percent == null) return 'start';
  return percent < 40 ? 'warm' : percent < 70 ? 'growing' : 'ready';
}

/** Soft colour behind the top of a screen. Draw it first, inside the thing that scrolls. */
export default function Glow({ tone, height = 320 }: { tone: GlowTone; height?: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [left, right] = TONES[tone];
  return (
    <View style={[styles.box, { height }]} pointerEvents="none">
      <Svg width="100%" height={height}>
        <Defs>
          <RadialGradient id={`${id}a`} cx="15%" cy="0%" r="88%" fx="15%" fy="0%">
            <Stop offset="0" stopColor={left} stopOpacity={1} />
            <Stop offset="1" stopColor={left} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={`${id}b`} cx="90%" cy="0%" r="92%" fx="90%" fy="0%">
            <Stop offset="0" stopColor={right} stopOpacity={1} />
            <Stop offset="1" stopColor={right} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id}a)`} />
        <Rect width="100%" height="100%" fill={`url(#${id}b)`} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({ box: { position: 'absolute', top: 0, left: 0, right: 0 } });
