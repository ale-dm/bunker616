import React, { useRef } from 'react';
import { ImageStyle, StyleProp, View } from 'react-native';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useAuth } from '@features/auth/AuthContext';
import { getAuthHeader } from '@shared/api/client';
import { useTheme } from '@shared/theme';
import { isCoverCached, markCoverCached, shouldFadeCover } from './coverLoadCache';

const FADE_DURATION_MS = 180;

interface Props {
  uri: string;
  style?: StyleProp<ImageStyle>;
}

interface ImageProps extends Props {
  headers: Record<string, string>;
}

function CoverImageView({ uri, style, headers }: ImageProps) {
  const reducedMotion = useReducedMotion();
  const visibleAtStart = reducedMotion || isCoverCached(uri);
  const opacity = useSharedValue(visibleAtStart ? 1 : 0);
  const startedAt = useRef(Date.now());
  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  const handleLoad = () => {
    const shouldFade = shouldFadeCover(uri, Date.now() - startedAt.current, reducedMotion);
    markCoverCached(uri);
    if (shouldFade) {
      opacity.value = withTiming(1, {
        duration: FADE_DURATION_MS,
        reduceMotion: ReduceMotion.System,
      });
    } else {
      opacity.value = 1;
    }
  };

  return (
    <Animated.Image
      source={{ uri, headers }}
      style={[style, animatedStyle]}
      resizeMode="cover"
      fadeDuration={0}
      onLoad={handleLoad}
    />
  );
}

export function CoverImage({ uri, style }: Props) {
  const { credentials } = useAuth();
  const { colors } = useTheme();

  return (
    <View style={[style, { backgroundColor: colors.tertiaryBackground, overflow: 'hidden' }]}>
      {credentials && !!uri && (
        <CoverImageView
          key={uri}
          uri={uri}
          style={style}
          headers={{ Authorization: getAuthHeader(credentials) }}
        />
      )}
    </View>
  );
}
