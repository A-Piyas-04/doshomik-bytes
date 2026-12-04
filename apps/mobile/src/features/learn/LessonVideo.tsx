import { useEventListener } from 'expo';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View, useWindowDimensions, type GestureResponderEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useT } from '@/i18n';
import { useColors } from '@/theme/theme';
import { minTouch, radius, space } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { ArrowClockwise, ArrowCounterClockwise, CornersOut, Pause, Play, SpeakerHigh, SpeakerLow, SpeakerSlash } from '@/ui/icons';
import { Tap } from '@/ui/Tap';

/** Controls sit on the video itself, so they are white on a dark wash in both themes. */
const WHITE = '#FFFFFF';
const TRACK = 'rgba(255, 255, 255, 0.3)';
const WASH = 'rgba(8, 9, 12, 0.4)';
/** The bottom bar is darker so times and buttons stay readable over the light lesson frames. */
const BAR = 'rgba(8, 9, 12, 0.78)';
const SPEEDS = [1, 1.25, 1.5, 2, 0.75] as const;
const SKIP_SECONDS = 10;
const HIDE_AFTER_MS = 3000;
const DOUBLE_TAP_MS = 280;

/**
 * A lesson video with the controls people expect from a phone player: play and pause, 10-second
 * skips (buttons, or double-tap the left or right half), a draggable seek bar with times, mute and
 * volume, playback speed and full screen (which hands over to the system player and its controls).
 *
 * The box is sized from the space the lesson really has (measured, not the window, which on web or
 * a tablet can be wider than the column) and is exactly the video's shape, so nothing is cropped:
 * a portrait lesson fills the phone's width, capped at 70% of the screen's height.
 */
export function LessonVideo({ uri, poster, aspect }: { uri: string; poster: string | null; aspect: number }) {
  const t = useT();
  const colors = useColors();
  const { height: screenHeight } = useWindowDimensions();
  const [available, setAvailable] = useState(0);
  const width = Math.min(available, screenHeight * 0.7 * aspect);
  const height = width / aspect;

  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
    p.timeUpdateEventInterval = 0.25;
  });
  const viewRef = useRef<VideoView>(null);

  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [speed, setSpeed] = useState<number>(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [shown, setShown] = useState(true);
  // Bumped by every control use, so the hide timer starts over from the last touch.
  const [poke, setPoke] = useState(0);
  const [scrubbing, setScrubbing] = useState(false);
  const [skipFlash, setSkipFlash] = useState<'back' | 'forward' | null>(null);

  useEventListener(player, 'playingChange', ({ isPlaying }) => {
    setPlaying(isPlaying);
    if (isPlaying) setEnded(false);
  });
  useEventListener(player, 'statusChange', ({ status }) => setLoading(status === 'loading'));
  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    if (!scrubbing) setTime(currentTime);
    if (player.duration > 0) setDuration(player.duration);
  });
  useEventListener(player, 'sourceLoad', ({ duration: d }) => setDuration(d));
  useEventListener(player, 'playToEnd', () => {
    setEnded(true);
    setShown(true);
  });
  useEventListener(player, 'mutedChange', ({ muted: m }) => setMuted(m));
  useEventListener(player, 'volumeChange', ({ volume: v }) => setVolume(v));

  // While it plays, the controls step aside after a few seconds; any touch brings them back.
  useEffect(() => {
    if (!shown || !playing || scrubbing) return;
    const timer = setTimeout(() => setShown(false), HIDE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [shown, playing, scrubbing, poke]);

  useEffect(() => {
    if (!skipFlash) return;
    const timer = setTimeout(() => setSkipFlash(null), 600);
    return () => clearTimeout(timer);
  }, [skipFlash]);

  const wake = () => {
    setShown(true);
    setPoke((n) => n + 1);
  };

  // The player is a native object, not React state: setting its properties is how it is driven.
  /* eslint-disable react-hooks/immutability */
  const togglePlay = () => {
    wake();
    if (ended) {
      player.replay();
      player.play();
    } else if (playing) player.pause();
    else player.play();
  };
  const start = () => {
    setStarted(true);
    wake();
    player.play();
  };
  const skip = (direction: 'back' | 'forward') => {
    player.seekBy(direction === 'back' ? -SKIP_SECONDS : SKIP_SECONDS);
    setTime((now) => Math.max(0, Math.min(duration || now, now + (direction === 'back' ? -SKIP_SECONDS : SKIP_SECONDS))));
    setEnded(false);
    setSkipFlash(direction);
    wake();
  };
  const seekTo = (fraction: number) => {
    if (!duration) return;
    const next = fraction * duration;
    player.currentTime = next;
    setTime(next);
    if (fraction < 1) setEnded(false);
    wake();
  };
  const setLevel = (level: number) => {
    player.volume = level;
    player.muted = level === 0;
    setVolume(level);
    setMuted(level === 0);
    wake();
  };
  const toggleMute = () => {
    const next = !muted;
    player.muted = next;
    if (!next && volume === 0) player.volume = 1;
    setMuted(next);
    wake();
  };
  const cycleSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed as (typeof SPEEDS)[number]) + 1) % SPEEDS.length];
    player.playbackRate = next;
    setSpeed(next);
    wake();
  };
  /* eslint-enable react-hooks/immutability */
  const enterFullscreen = () => {
    // Full screen is the system player, so it gets the system controls while it is open.
    setFullscreen(true);
    requestAnimationFrame(() => void viewRef.current?.enterFullscreen().catch(() => setFullscreen(false)));
  };

  // One tap shows or hides the controls; a quick second tap on a half skips that way.
  const lastTap = useRef<{ at: number; side: 'back' | 'forward' } | null>(null);
  const singleTap = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => clearTimeout(singleTap.current ?? undefined), []);
  const onSurfaceTap = (e: GestureResponderEvent) => {
    const side = e.nativeEvent.locationX < width / 2 ? 'back' : 'forward';
    const now = Date.now();
    if (lastTap.current && lastTap.current.side === side && now - lastTap.current.at < DOUBLE_TAP_MS) {
      clearTimeout(singleTap.current ?? undefined);
      lastTap.current = null;
      skip(side);
      return;
    }
    lastTap.current = { at: now, side };
    clearTimeout(singleTap.current ?? undefined);
    singleTap.current = setTimeout(() => setShown((s) => !s), DOUBLE_TAP_MS);
  };

  const progress = duration > 0 ? Math.min(1, time / duration) : 0;
  const level = muted ? 0 : volume;
  const VolumeIcon = level === 0 ? SpeakerSlash : level < 0.5 ? SpeakerLow : SpeakerHigh;
  const compact = width < 300;

  return (
    <View style={styles.row} onLayout={(e) => setAvailable(e.nativeEvent.layout.width)}>
      {width > 0 ? (
        <View style={{ width, height, backgroundColor: '#000', overflow: 'hidden' }}>
          <VideoView
            ref={viewRef}
            player={player}
            style={{ width, height }}
            contentFit="contain"
            nativeControls={fullscreen}
            fullscreenOptions={{ enable: true }}
            onFullscreenEnter={() => setFullscreen(true)}
            onFullscreenExit={() => setFullscreen(false)}
          />

          {!started && poster ? (
            <Tap style={[StyleSheet.absoluteFill, styles.center]} feedback="none" accessibilityLabel={t('learn.playVideo')} onPress={start}>
              <Image source={{ uri: poster }} style={StyleSheet.absoluteFill} contentFit="contain" />
              <View style={[styles.bigButton, { backgroundColor: colors.accent }]}>
                <Play size={28} weight="fill" color={colors.onAccent} style={styles.playNudge} />
              </View>
            </Tap>
          ) : !started ? (
            <Tap style={[StyleSheet.absoluteFill, styles.center]} feedback="none" accessibilityLabel={t('learn.playVideo')} onPress={start}>
              <View style={[styles.bigButton, { backgroundColor: colors.accent }]}>
                <Play size={28} weight="fill" color={colors.onAccent} style={styles.playNudge} />
              </View>
            </Tap>
          ) : fullscreen ? null : (
            <>
              <Tap style={StyleSheet.absoluteFill} feedback="none" accessibilityLabel={shown ? t('learn.video.hideControls') : t('learn.video.showControls')} onPress={onSurfaceTap} />
              {skipFlash ? (
                <View pointerEvents="none" style={[styles.skipFlash, skipFlash === 'back' ? { left: space.xl } : { right: space.xl }]}>
                  {skipFlash === 'back' ? <ArrowCounterClockwise size={22} color={WHITE} /> : <ArrowClockwise size={22} color={WHITE} />}
                  <AppText variant="micro" style={styles.white}>
                    {skipFlash === 'back' ? `−${SKIP_SECONDS}s` : `+${SKIP_SECONDS}s`}
                  </AppText>
                </View>
              ) : null}

              {shown ? (
                <View style={[StyleSheet.absoluteFill, styles.wash]} pointerEvents="box-none">
                  <View style={styles.middle} pointerEvents="box-none">
                    <Tap style={styles.skipButton} accessibilityLabel={t('learn.video.back10')} onPress={() => skip('back')}>
                      <ArrowCounterClockwise size={26} color={WHITE} />
                      <AppText variant="micro" style={[styles.white, styles.skipText]}>
                        {SKIP_SECONDS}
                      </AppText>
                    </Tap>
                    <Tap
                      style={[styles.bigButton, { backgroundColor: colors.accent }]}
                      accessibilityLabel={ended ? t('learn.video.replay') : playing ? t('learn.video.pause') : t('learn.video.play')}
                      onPress={togglePlay}
                    >
                      {loading && !ended ? (
                        <ActivityIndicator color={colors.onAccent} />
                      ) : ended ? (
                        <ArrowCounterClockwise size={28} weight="bold" color={colors.onAccent} />
                      ) : playing ? (
                        <Pause size={28} weight="fill" color={colors.onAccent} />
                      ) : (
                        <Play size={28} weight="fill" color={colors.onAccent} style={styles.playNudge} />
                      )}
                    </Tap>
                    <Tap style={styles.skipButton} accessibilityLabel={t('learn.video.forward10')} onPress={() => skip('forward')}>
                      <ArrowClockwise size={26} color={WHITE} />
                      <AppText variant="micro" style={[styles.white, styles.skipText]}>
                        {SKIP_SECONDS}
                      </AppText>
                    </Tap>
                  </View>

                  <View style={styles.bottom} pointerEvents="box-none">
                    <Scrub
                      value={progress}
                      label={t('learn.video.seek')}
                      valueText={`${clock(time)} / ${clock(duration)}`}
                      step={duration > 0 ? SKIP_SECONDS / duration : 0.1}
                      fill={colors.accent}
                      onStart={() => setScrubbing(true)}
                      onChange={seekTo}
                      onEnd={() => setScrubbing(false)}
                    />
                    <View style={styles.toolbar}>
                      <AppText variant="mono" style={[styles.white, styles.flex]} numberOfLines={1}>
                        {clock(time)} / {clock(duration)}
                      </AppText>
                      <Tap style={styles.tool} accessibilityLabel={muted ? t('learn.video.unmute') : t('learn.video.mute')} onPress={toggleMute}>
                        <VolumeIcon size={22} color={WHITE} />
                      </Tap>
                      {compact ? null : (
                        <View style={styles.volume}>
                          <Scrub value={level} label={t('learn.video.volume')} valueText={`${Math.round(level * 100)}%`} step={0.1} fill={WHITE} onChange={setLevel} />
                        </View>
                      )}
                      <Tap style={styles.tool} accessibilityLabel={t('learn.video.speed', { rate: `${speed}×` })} onPress={cycleSpeed}>
                        <AppText variant="bodyStrong" style={styles.white}>
                          {speed}×
                        </AppText>
                      </Tap>
                      <Tap style={styles.tool} accessibilityLabel={t('learn.video.fullscreen')} onPress={enterFullscreen}>
                        <CornersOut size={22} color={WHITE} />
                      </Tap>
                    </View>
                  </View>
                </View>
              ) : (
                // With the controls away, a thin line still shows how far along the lesson is.
                <View pointerEvents="none" style={[styles.thinTrack, { backgroundColor: TRACK }]}>
                  <View style={{ width: `${progress * 100}%`, height: '100%', backgroundColor: colors.accent }} />
                </View>
              )}
            </>
          )}
        </View>
      ) : null}
    </View>
  );
}

/**
 * A draggable bar (seek and volume): a 44-point-tall touch strip around a thin track, so a thumb
 * can grab it. Screen readers get it as an adjustable control that steps up and down.
 */
function Scrub({
  value,
  label,
  valueText,
  step,
  fill,
  onChange,
  onStart,
  onEnd,
}: {
  value: number;
  label: string;
  valueText: string;
  step: number;
  fill: string;
  onChange: (fraction: number) => void;
  onStart?: () => void;
  onEnd?: () => void;
}) {
  const [barWidth, setBarWidth] = useState(0);
  const [dragging, setDragging] = useState(false);
  const at = (x: number) => (barWidth > 0 ? clamp(x / barWidth) : value);
  // A touch on the bar jumps there; dragging follows the thumb. It claims the touch at once, so a
  // drag that starts on the bar never scrolls the lesson.
  const drag = Gesture.Pan()
    .runOnJS(true)
    .minDistance(0)
    .onStart((e) => {
      setDragging(true);
      onStart?.();
      onChange(at(e.x));
    })
    .onUpdate((e) => onChange(at(e.x)))
    .onFinalize(() => {
      setDragging(false);
      onEnd?.();
    });

  return (
    <GestureDetector gesture={drag}>
      <View
        style={styles.scrub}
        onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: valueText }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => onChange(clamp(value + (e.nativeEvent.actionName === 'increment' ? step : -step)))}
      >
        <View pointerEvents="none" style={[styles.track, { backgroundColor: TRACK }]}>
          <View style={{ width: `${value * 100}%`, height: '100%', backgroundColor: fill }} />
        </View>
        <View pointerEvents="none" style={[styles.thumb, { left: Math.max(0, value * barWidth - 8), backgroundColor: fill }, dragging ? styles.thumbActive : null]} />
      </View>
    </GestureDetector>
  );
}

function clamp(n: number) {
  return Math.max(0, Math.min(1, n));
}

/** 75 → "1:15". */
function clock(seconds: number) {
  const s = Math.max(0, Math.floor(seconds || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  row: { alignSelf: 'stretch', alignItems: 'center', backgroundColor: '#000' },
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#000' },
  white: { color: WHITE },
  wash: { backgroundColor: WASH, justifyContent: 'space-between' },
  middle: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.x3 },
  // Rounded squares, like the play mark on feed reels (only avatars are circles).
  bigButton: { width: 64, height: 64, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  // A triangle's weight sits left of its box; nudged right it reads as centred.
  playNudge: { marginLeft: space.xxs },
  skipButton: { width: 52, height: 52, borderRadius: radius.md, backgroundColor: BAR, alignItems: 'center', justifyContent: 'center' },
  skipText: { position: 'absolute', fontSize: 9, lineHeight: 11 },
  bottom: { backgroundColor: BAR, paddingHorizontal: space.md, paddingTop: space.xs },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: space.xxs },
  tool: { minWidth: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center' },
  volume: { width: 72 },
  scrub: { height: minTouch - 12, justifyContent: 'center' },
  track: { height: 4, borderRadius: 2, overflow: 'hidden' },
  thumb: { position: 'absolute', top: '50%', marginTop: -8, width: 16, height: 16, borderRadius: radius.full },
  thumbActive: { transform: [{ scale: 1.25 }] },
  thinTrack: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3 },
  skipFlash: { position: 'absolute', top: '50%', marginTop: -28, width: 56, height: 56, borderRadius: radius.md, backgroundColor: WASH, alignItems: 'center', justifyContent: 'center' },
});
