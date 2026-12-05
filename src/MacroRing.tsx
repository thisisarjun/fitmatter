import Svg, { Circle } from 'react-native-svg';
import { Macros, macroSplit } from './macros';

const SIZE = 120;
const STROKE = 16;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const SEGMENTS = [
  { key: 'carbs', color: '#f5a623' },
  { key: 'protein', color: '#4a90e2' },
  { key: 'fat', color: '#e94b6a' },
] as const;

export function MacroRing({ total }: { total: Macros }) {
  const split = macroSplit(total);
  let offset = 0;

  return (
    <Svg width={SIZE} height={SIZE} style={{ alignSelf: 'center' }}>
      <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke="#e5e5e5" strokeWidth={STROKE} fill="none" />
      {SEGMENTS.map(({ key, color }) => {
        const length = split[key] * CIRCUMFERENCE;
        const start = offset;
        offset += length;
        if (length === 0) return null;
        return (
          <Circle
            key={key}
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            stroke={color}
            strokeWidth={STROKE}
            fill="none"
            strokeDasharray={`${length} ${CIRCUMFERENCE - length}`}
            strokeDashoffset={-start}
            rotation={-90}
            origin={`${SIZE / 2}, ${SIZE / 2}`}
          />
        );
      })}
    </Svg>
  );
}
