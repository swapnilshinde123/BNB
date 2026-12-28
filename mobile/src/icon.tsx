import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors } from '@/theme';
import { ICONS } from '@/iconData';

const EXTRA = {
  send: [['path', { d: 'M5 12h14M13 6l6 6-6 6' }]],
  clock: [
    ['circle', { cx: '12', cy: '12', r: '9' }],
    ['path', { d: 'M12 7v5l3 2' }],
  ],
  mail: [
    ['rect', { x: '2', y: '5', width: '20', height: '14', rx: '2' }],
    ['path', { d: 'm2 7 10 7 10-7' }],
  ],
} as const;

export type IconName = keyof typeof ICONS | keyof typeof EXTRA;

type Props = { name: IconName; size?: number; color?: string; width?: number; fill?: string };

/** The design's own stroked icons, drawn the same way at any size. */
export function Icon({ name, size = 22, color = colors.ink, width = 1.8, fill = 'none' }: Props) {
  type Shape = readonly [string, Record<string, string>];
  const all = { ...ICONS, ...EXTRA } as unknown as Record<string, readonly Shape[]>;
  const shapes = all[name] || [];
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
      {shapes.map(([tag, a], i) => {
        if (tag === 'circle') return <Circle key={i} cx={a.cx} cy={a.cy} r={a.r} />;
        if (tag === 'rect') return <Rect key={i} x={a.x} y={a.y} width={a.width} height={a.height} rx={a.rx} />;
        return <Path key={i} d={a.d} />;
      })}
    </Svg>
  );
}
