import QRCode from 'qrcode';
import { useMemo } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';

/** A QR code drawn as one SVG path, for scanning with a UPI app on another phone. */
export function QR({ value, size = 176, label }: { value: string; size?: number; label: string }) {
  const { d, n } = useMemo(() => {
    const q = QRCode.create(value, { errorCorrectionLevel: 'M' });
    const m = q.modules,
      count = m.size;
    let path = '';
    for (let y = 0; y < count; y++) for (let x = 0; x < count; x++) if (m.get(x, y)) path += `M${x + 2} ${y + 2}h1v1h-1z`;
    return { d: path, n: count + 4 };
  }, [value]);
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${n} ${n}`} accessibilityLabel={label} accessibilityRole="image">
      <Rect width={n} height={n} fill="#fff" />
      <Path d={d} fill="#1d211f" />
    </Svg>
  );
}
