import React, { useEffect, useRef } from 'react';
import { View, Animated, StyleSheet, Dimensions, Easing } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, Path, G, Use } from 'react-native-svg';

const { width: W, height: H } = Dimensions.get('window');

// ── Animated Cloud ────────────────────────────────────────────
const Cloud = ({ top, width, height, color, duration, delay }) => {
  const x = useRef(new Animated.Value(-width)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(x, {
          toValue: W + width,
          duration,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(x, { toValue: -width, duration: 0, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);

  return (
    <Animated.View
      style={[
        styles.cloud,
        {
          top: H * top,
          width,
          height,
          backgroundColor: color,
          transform: [{ translateX: x }],
        },
      ]}
    />
  );
};

// ── Animated Bird ─────────────────────────────────────────────
const Bird = ({ top, delay, duration }) => {
  const x = useRef(new Animated.Value(-30)).current;
  const wing = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.timing(x, {
        toValue: W + 30,
        duration,
        delay,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(wing, { toValue: 1, duration: 300, useNativeDriver: true }),
        Animated.timing(wing, { toValue: 0, duration: 300, useNativeDriver: true }),
      ])
    ).start();

    return () => { x.stopAnimation(); wing.stopAnimation(); };
  }, []);

  const leftWing = wing.interpolate({ inputRange: [0, 1], outputRange: ['-15deg', '-35deg'] });
  const rightWing = wing.interpolate({ inputRange: [0, 1], outputRange: ['15deg', '35deg'] });

  return (
    <Animated.View style={[styles.bird, { top: H * top, transform: [{ translateX: x }] }]}>
      <Animated.View style={[styles.wing, styles.wingLeft, { transform: [{ rotate: leftWing }] }]} />
      <Animated.View style={[styles.wing, styles.wingRight, { transform: [{ rotate: rightWing }] }]} />
    </Animated.View>
  );
};

// ── Animated Waves ────────────────────────────────────────────
const Waves = () => {
  const wave = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.timing(wave, {
        toValue: 1,
        duration: 7000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    ).start();
  }, []);

  const tx1 = wave.interpolate({ inputRange: [0, 1], outputRange: [-90, 85] });
  const tx2 = wave.interpolate({ inputRange: [0, 1], outputRange: [-90, 85] });

  return (
    <View style={styles.waveContainer}>
      <Svg
        viewBox="0 24 150 28"
        width={W}
        height={120}
        preserveAspectRatio="none"
      >
        <Defs>
          <Path
            id="wave"
            d="M-160 44c30 0 58-18 88-18s58 18 88 18 58-18 88-18 58 18 88 18v44h-352z"
          />
        </Defs>
        <G>
          <AnimatedUse href="#wave" x={48} y={0} fill="rgba(86,180,211,0.7)" tx={tx1} />
          <AnimatedUse href="#wave" x={48} y={3} fill="rgba(86,180,211,0.5)" tx={tx2} delay={3000} />
          <AnimatedUse href="#wave" x={48} y={5} fill="rgba(86,180,211,0.3)" tx={tx1} />
          <Use href="#wave" x={48} y={7} fill="#56b4d3" />
        </G>
      </Svg>
    </View>
  );
};

// SVG Use doesn't support native animation directly, so we layer static waves
// and translate the container instead
const AnimatedUse = ({ href, x, y, fill }) => (
  <Use href={href} x={x} y={y} fill={fill} />
);

// ── Venus (twinkling star) ─────────────────────────────────────
const Venus = () => {
  const opacity = useRef(new Animated.Value(0.6)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 2000, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.6, duration: 2000, useNativeDriver: true }),
      ])
    ).start();
  }, []);
  return <Animated.View style={[styles.venus, { opacity }]} />;
};

// ── Main MorningTide ──────────────────────────────────────────
const MorningTide = () => (
  <View style={StyleSheet.absoluteFill} pointerEvents="none">
    {/* Sky gradient */}
    <LinearGradient
      colors={[
        '#1a1525', '#252035', '#352845', '#453552',
        '#55405a', '#684a62', '#7a5568', '#8c6270',
        '#9d7075', '#ae807a', '#be9080', '#cca085',
        '#d8b08a', '#e2c090', '#e8cc98', '#edd8a5', '#f2e4b5',
      ]}
      style={StyleSheet.absoluteFill}
    />


    {/* Clouds */}
    <Cloud top={0.15} width={200} height={18} color="rgba(180,100,120,0.45)" duration={80000} delay={0} />
    <Cloud top={0.22} width={140} height={14} color="rgba(200,120,130,0.35)" duration={70000} delay={20000} />
    <Cloud top={0.35} width={260} height={22} color="rgba(255,160,130,0.5)" duration={90000} delay={10000} />
    <Cloud top={0.45} width={240} height={20} color="rgba(255,140,140,0.5)" duration={65000} delay={30000} />
    <Cloud top={0.58} width={200} height={16} color="rgba(255,190,130,0.6)" duration={55000} delay={40000} />
    <Cloud top={0.65} width={220} height={18} color="rgba(255,200,140,0.6)" duration={75000} delay={15000} />

    {/* Birds */}
    <Bird top={0.18} delay={0} duration={15000} />
    <Bird top={0.21} delay={2000} duration={15000} />
    <Bird top={0.19} delay={4000} duration={15000} />
    <Bird top={0.28} delay={6000} duration={18000} />
    <Bird top={0.30} delay={8000} duration={18000} />
    <Bird top={0.22} delay={12000} duration={20000} />
    <Bird top={0.24} delay={14000} duration={20000} />

    {/* Horizon glow */}
    <LinearGradient
      colors={['transparent', 'rgba(255,240,200,0.15)', 'rgba(255,200,130,0.07)']}
      style={[StyleSheet.absoluteFill, { top: H * 0.75 }]}
    />

    {/* Waves */}
    <Waves />
  </View>
);

const styles = StyleSheet.create({
  cloud: {
    position: 'absolute',
    borderRadius: 100,
    opacity: 0.7,
    filter: undefined,
  },
  bird: {
    position: 'absolute',
    width: 20,
    height: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wing: {
    width: 9,
    height: 2,
    backgroundColor: 'rgba(25,20,30,0.75)',
    borderRadius: 10,
    position: 'absolute',
  },
  wingLeft: { left: 0, transformOrigin: 'right center' },
  wingRight: { right: 0, transformOrigin: 'left center' },
  venus: {
    position: 'absolute',
    top: H * 0.08,
    right: W * 0.15,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#fff',
    shadowColor: '#fff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 6,
  },
  waveContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    width: W,
    height: 120,
  },
});

export default MorningTide;
