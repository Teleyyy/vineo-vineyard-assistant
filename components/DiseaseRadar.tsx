import { View, Text, StyleSheet } from 'react-native';
import Svg, { Polygon, Circle, Line, Text as SvgText } from 'react-native-svg';
import { DiseaseRisk } from '../types';
import { Colors } from '../constants/colors';

interface Props {
  diseases: DiseaseRisk[];
  size?: number;
}

export function DiseaseRadar({ diseases, size = 180 }: Props) {
  if (diseases.length === 0) return null;

  const cx = size / 2;
  const cy = size / 2;
  const r  = (size / 2) - 28; // radius for 100%
  const n  = Math.min(6, diseases.length);
  const displayed = diseases.slice(0, n);

  // Angle per axis, starting from top
  const angle = (i: number) => (Math.PI * 2 * i) / n - Math.PI / 2;

  // Point on circle
  const pt = (i: number, value: number) => {
    const a = angle(i);
    const rv = (value / 100) * r;
    return { x: cx + rv * Math.cos(a), y: cy + rv * Math.sin(a) };
  };

  // Label position (slightly outside the max ring)
  const labelPt = (i: number) => {
    const a = angle(i);
    const rr = r + 16;
    return { x: cx + rr * Math.cos(a), y: cy + rr * Math.sin(a) };
  };

  // Rings at 25, 50, 75, 100%
  const rings = [25, 50, 75, 100];

  // Data polygon points
  const dataPoints = displayed
    .map((d, i) => { const p = pt(i, d.level); return `${p.x},${p.y}`; })
    .join(' ');

  // Axis end points
  const axisPoints = displayed.map((_, i) => pt(i, 100));

  // Dominant color from highest disease
  const maxLevel = Math.max(...displayed.map((d) => d.level));
  const fillColor = maxLevel >= 60 ? Colors.danger
                  : maxLevel >= 35 ? Colors.amber
                  : Colors.sage;

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        {/* Ring grid */}
        {rings.map((pct) => (
          <Polygon
            key={pct}
            points={displayed.map((_, i) => {
              const p = pt(i, pct);
              return `${p.x},${p.y}`;
            }).join(' ')}
            fill="none"
            stroke={Colors.border}
            strokeWidth={0.8}
          />
        ))}

        {/* Axis lines */}
        {axisPoints.map((p, i) => (
          <Line
            key={i}
            x1={cx} y1={cy} x2={p.x} y2={p.y}
            stroke={Colors.border} strokeWidth={0.8}
          />
        ))}

        {/* Data polygon */}
        <Polygon
          points={dataPoints}
          fill={fillColor + '33'}
          stroke={fillColor}
          strokeWidth={1.5}
        />

        {/* Data points */}
        {displayed.map((d, i) => {
          const p = pt(i, d.level);
          return <Circle key={i} cx={p.x} cy={p.y} r={3} fill={d.color} />;
        })}

        {/* Labels */}
        {displayed.map((d, i) => {
          const lp = labelPt(i);
          const a  = angle(i) * (180 / Math.PI);
          const name = (d.namePL ?? d.name).split(' ')[0]; // first word only
          return (
            <SvgText
              key={i}
              x={lp.x}
              y={lp.y + 4}
              fontSize={8}
              fill={Colors.textTertiary}
              textAnchor="middle"
            >
              {name}
            </SvgText>
          );
        })}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center' },
});
