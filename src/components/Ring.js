import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { C } from '../theme';

// Çanta ilerleme halkası: kaç eşyanın çantada olduğunu gösterir.
export default function Ring({ value, total, size = 112 }) {
  const stroke = 12, r = (size - stroke) / 2, c = 2 * Math.PI * r, p = total ? value / total : 0;
  return (
    <View style={{ width: size, height: size }} accessibilityLabel={`${total} eşyadan ${value} tanesi çantada`}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={C.card2} strokeWidth={stroke} fill="none" />
        {p > 0 && (
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={C.lime} strokeWidth={stroke} fill="none" strokeLinecap="round"
            strokeDasharray={`${c * p} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        )}
      </Svg>
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={{ color: C.text, fontSize: 26, fontWeight: '800', letterSpacing: -0.5 }}>{value}/{total}</Text>
        <Text style={{ color: C.muted, fontSize: 12 }}>hazır</Text>
      </View>
    </View>
  );
}
