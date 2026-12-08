import QRCode from "qrcode";
import { useMemo } from "react";
import Svg, { Rect } from "react-native-svg";
import { View } from "react-native";

interface QrCodeSvgProps {
  value: string;
  size?: number;
}

export function QrCodeSvg({ value, size = 190 }: QrCodeSvgProps) {
  const matrix = useMemo(() => {
    const qr = QRCode.create(value, { errorCorrectionLevel: "M" });
    const count = qr.modules.size;
    const cells: Array<{ x: number; y: number }> = [];
    for (let y = 0; y < count; y += 1) {
      for (let x = 0; x < count; x += 1) {
        if (qr.modules.get(y, x)) {
          cells.push({ x, y });
        }
      }
    }
    return { count, cells };
  }, [value]);

  const cellSize = size / matrix.count;

  return (
    <View className="rounded-2xl bg-white p-3 border border-neutral-200 items-center justify-center">
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Rect x={0} y={0} width={size} height={size} fill="#ffffff" />
        {matrix.cells.map((cell) => (
          <Rect
            key={`${cell.x}-${cell.y}`}
            x={cell.x * cellSize}
            y={cell.y * cellSize}
            width={cellSize + 0.2}
            height={cellSize + 0.2}
            fill="#212121"
          />
        ))}
      </Svg>
    </View>
  );
}
