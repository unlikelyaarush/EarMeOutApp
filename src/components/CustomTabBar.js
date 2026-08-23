import React, { useRef, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../lib/theme';

const TABS = [
  { name: 'Chat',      iconActive: 'chatbubbles',   iconInactive: 'chatbubbles-outline' },
  { name: 'Journal',   iconActive: 'book',          iconInactive: 'book-outline' },
  { name: 'Events',    iconActive: 'calendar',      iconInactive: 'calendar-outline' },
  { name: 'Reminders', iconActive: 'notifications', iconInactive: 'notifications-outline' },
  { name: 'Profile',   iconActive: 'person',        iconInactive: 'person-outline' },
];

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const BAR_H_PADDING = 16; // wrapper left+right margin each side
const BAR_INNER_PADDING = 8; // bar paddingHorizontal
const BAR_WIDTH = SCREEN_WIDTH - BAR_H_PADDING * 2;
const TAB_WIDTH = (BAR_WIDTH - BAR_INNER_PADDING * 2) / TABS.length;

export default function CustomTabBar({ state, navigation }) {
  const insets = useSafeAreaInsets();
  const { dark, colors } = useTheme();
  const slideAnim = useRef(new Animated.Value(state.index * TAB_WIDTH)).current;

  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: state.index * TAB_WIDTH,
      useNativeDriver: true,
      stiffness: 180,
      damping: 20,
      mass: 1,
    }).start();
  }, [state.index]);

  // Hide when Chat tab (index 0) is active — kept after all hooks to avoid hooks-count mismatch
  const hidden = state.index === 0;

  return (
    <View style={[styles.wrapper, { marginBottom: insets.bottom > 0 ? insets.bottom : 12 }, hidden && { display: 'none' }]}>
      <View style={[styles.bar, { backgroundColor: dark ? 'rgba(28,28,30,0.96)' : 'rgba(255,255,255,0.96)' }]}>
        {/* Sliding teal pill */}
        <Animated.View
          style={[
            styles.slider,
            { transform: [{ translateX: slideAnim }] },
          ]}
        />

        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const tab = TABS.find(t => t.name === route.name) || TABS[0];

          return (
            <TouchableOpacity
              key={route.key}
              onPress={() => {
                const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
              }}
              style={styles.tab}
              activeOpacity={0.75}
            >
              <Ionicons
                name={focused ? tab.iconActive : tab.iconInactive}
                size={22}
                color={focused ? '#fff' : colors.textSecondary}
              />
              <Text style={[styles.label, { color: colors.textSecondary }, focused && styles.labelActive]}>
                {route.name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    bottom: 0,
    left: BAR_H_PADDING,
    right: BAR_H_PADDING,
    backgroundColor: 'transparent',
  },
  bar: {
    flexDirection: 'row',
    borderRadius: 30,
    overflow: 'hidden',
    paddingVertical: 10,
    paddingHorizontal: BAR_INNER_PADDING,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 18,
    elevation: 14,
  },
  slider: {
    position: 'absolute',
    top: 10,
    left: BAR_INNER_PADDING,
    width: TAB_WIDTH,
    height: 46,
    backgroundColor: '#3a9e8f',
    borderRadius: 22,
  },
  tab: {
    width: TAB_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    gap: 3,
  },
  label: {
    fontSize: 10,
    fontWeight: '500',
    color: 'rgba(60,60,60,0.5)',
  },
  labelActive: {
    color: '#fff',
    fontWeight: '700',
  },
});
