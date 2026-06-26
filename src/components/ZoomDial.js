import React, { useRef } from 'react';
import { View, Text, PanResponder, Animated, StyleSheet, Dimensions } from 'react-native';

const DIAL_SIZE = 180;
const TICK_COUNT = 9; // 1x to 9x
const MIN_ZOOM = 0;
const MAX_ZOOM = 1;

function getZoomForAngle(angle) {
  // Map angle (-135 to 135) to zoom (0 to 1)
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, (angle + 135) / 270));
}

function getAngleForZoom(zoom) {
  // Map zoom (0 to 1) to angle (-135 to 135)
  return zoom * 270 - 135;
}

export default function ZoomDial({ zoom, setZoom }) {
  const angle = useRef(new Animated.Value(getAngleForZoom(zoom))).current;

  // Update angle when zoom changes externally
  React.useEffect(() => {
    Animated.timing(angle, {
      toValue: getAngleForZoom(zoom),
      duration: 120,
      useNativeDriver: false,
    }).start();
  }, [zoom]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderMove: (evt, gestureState) => {
        const { moveX, moveY } = evt.nativeEvent;
        const centerX = Dimensions.get('window').width / 2;
        const centerY = Dimensions.get('window').height - 160; // bottom offset
        const dx = moveX - centerX;
        const dy = moveY - centerY;
        let theta = Math.atan2(dy, dx) * (180 / Math.PI);
        // Clamp to dial range
        theta = Math.max(-135, Math.min(135, theta));
        const newZoom = getZoomForAngle(theta);
        setZoom(newZoom);
      },
    })
  ).current;

  // Render tick marks and labels
  const ticks = [];
  for (let i = 0; i < TICK_COUNT; i++) {
    const tickAngle = -135 + (270 * i) / (TICK_COUNT - 1);
    const rad = (tickAngle * Math.PI) / 180;
    const x = DIAL_SIZE / 2 + (DIAL_SIZE / 2 - 24) * Math.cos(rad);
    const y = DIAL_SIZE / 2 + (DIAL_SIZE / 2 - 24) * Math.sin(rad);
    const label = `${i + 1}x`;
    ticks.push(
      <View
        key={i}
        style={[
          styles.tick,
          {
            left: x - 10,
            top: y - 10,
            opacity: 0.7,
          },
        ]}
      >
        <Text style={styles.tickLabel}>{label}</Text>
      </View>
    );
  }

  return (
    <Animated.View
      style={[
        styles.dialContainer,
        { opacity: 0.92 },
        { transform: [{ translateY: 0 }] },
      ]}
      {...panResponder.panHandlers}
      pointerEvents="auto"
    >
      <View style={styles.dial}>
        {ticks}
        <Animated.View
          style={[
            styles.indicator,
            {
              transform: [
                {
                  rotate: angle.interpolate({
                    inputRange: [-135, 135],
                    outputRange: ['-135deg', '135deg'],
                  }),
                },
                { translateY: -DIAL_SIZE / 2 + 32 },
              ],
            },
          ]}
        >
          <View style={styles.indicatorDot} />
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  dialContainer: {
    position: 'absolute',
    bottom: 110,
    left: '50%',
    marginLeft: -DIAL_SIZE / 2,
    width: DIAL_SIZE,
    height: DIAL_SIZE,
    backgroundColor: 'rgba(30,30,30,0.55)',
    borderRadius: DIAL_SIZE / 2,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 20,
  },
  dial: {
    width: DIAL_SIZE,
    height: DIAL_SIZE,
    borderRadius: DIAL_SIZE / 2,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.18)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  tick: {
    position: 'absolute',
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tickLabel: {
    color: 'white',
    fontSize: 13,
    fontWeight: '600',
    textShadowColor: '#000',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  indicator: {
    position: 'absolute',
    left: DIAL_SIZE / 2 - 8,
    top: DIAL_SIZE / 2 - 8,
    width: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  indicatorDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#007AFF',
    shadowColor: '#007AFF',
    shadowOpacity: 0.4,
    shadowRadius: 6,
  },
});
