import { useState, useEffect, useRef } from 'react';
import { Audio, InterruptionModeIOS, InterruptionModeAndroid } from 'expo-av';

export enum AppState {
  REQUESTING_PERMISSION = 'requesting_permission',
  PERMISSION_DENIED = 'permission_denied',
  IDLE = 'idle',
  LISTENING = 'listening',
  TALKING = 'talking',
  CHECK = 'check',
}

const VOICE_THRESHOLD_DB = -25;
const SILENCE_THRESHOLD_DB = -40;
const SILENCE_DURATION_MS = 1000;
const MIN_RECORDING_MS = 400;
const METERING_INTERVAL_MS = 100;
const PLAYBACK_RATE = 1.5;

export function useVoiceRecorder() {
  const [appState, setAppState] = useState<AppState>(AppState.REQUESTING_PERMISSION);
  const [error, setError] = useState<string | null>(null);

  const recordingRef = useRef<Audio.Recording | null>(null);
  const soundRef = useRef<Audio.Sound | null>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const speechDetectedRef = useRef(false);
  const speechStartTimeRef = useRef(0);
  const busyRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    init();
    return () => {
      mountedRef.current = false;
      cleanup();
    };
  }, []);

  async function init() {
    try {
      const { status } = await Audio.requestPermissionsAsync();
      if (!mountedRef.current) return;

      if (status !== 'granted') {
        setAppState(AppState.PERMISSION_DENIED);
        setError('Microphone permission is required. Please enable it in Settings.');
        return;
      }

      setAppState(AppState.IDLE);
      await startMonitoring();
    } catch {
      setError('Failed to initialize audio');
    }
  }

  async function cleanup() {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (recordingRef.current) {
      try {
        await recordingRef.current.stopAndUnloadAsync();
      } catch {}
      recordingRef.current = null;
    }
    if (soundRef.current) {
      try {
        await soundRef.current.unloadAsync();
      } catch {}
      soundRef.current = null;
    }
  }

  async function startMonitoring() {
    if (!mountedRef.current || busyRef.current) return;

    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        interruptionModeIOS: InterruptionModeIOS.DuckOthers,
        interruptionModeAndroid: InterruptionModeAndroid.DuckOthers,
        shouldDuckAndroid: true,
      });

      const recording = new Audio.Recording();
      await recording.prepareToRecordAsync({
        ...Audio.RecordingOptionsPresets.HIGH_QUALITY,
        isMeteringEnabled: true,
      });
      recording.setProgressUpdateInterval(METERING_INTERVAL_MS);

      recording.setOnRecordingStatusUpdate((status) => {
        if (!status.isRecording || status.metering === undefined) return;
        handleMetering(status.metering);
      });

      await recording.startAsync();
      recordingRef.current = recording;
      speechDetectedRef.current = false;

      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = null;
      }
    } catch {}

  }

  function handleMetering(db: number) {
    if (busyRef.current) return;

    if (!speechDetectedRef.current) {
      if (db > VOICE_THRESHOLD_DB) {
        speechDetectedRef.current = true;
        speechStartTimeRef.current = Date.now();
        setAppState(AppState.LISTENING);
        if (silenceTimerRef.current) {
          clearTimeout(silenceTimerRef.current);
          silenceTimerRef.current = null;
        }
      }
    } else {
      if (db > SILENCE_THRESHOLD_DB) {
        if (silenceTimerRef.current) {
          clearTimeout(silenceTimerRef.current);
          silenceTimerRef.current = null;
        }
      } else {
        if (!silenceTimerRef.current) {
          silenceTimerRef.current = setTimeout(() => {
            silenceTimerRef.current = null;
            stopAndPlayback();
          }, SILENCE_DURATION_MS);
        }
      }
    }
  }

  async function stopAndPlayback() {
    if (busyRef.current || !recordingRef.current) return;
    busyRef.current = true;

    try {
      const recording = recordingRef.current;
      recordingRef.current = null;

      const status = await recording.stopAndUnloadAsync();
      const elapsed = Date.now() - speechStartTimeRef.current;
      if (!mountedRef.current) return;

      if (elapsed < MIN_RECORDING_MS) {
        busyRef.current = false;
        setAppState(AppState.IDLE);
        await startMonitoring();
        return;
      }

      setAppState(AppState.TALKING);

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
        interruptionModeIOS: InterruptionModeIOS.DuckOthers,
        interruptionModeAndroid: InterruptionModeAndroid.DuckOthers,
        shouldDuckAndroid: true,
      });

      const { sound } = await recording.createNewLoadedSoundAsync();
      if (!mountedRef.current) {
        await sound.unloadAsync();
        return;
      }

      soundRef.current = sound;

      await sound.setRateAsync(PLAYBACK_RATE, false);

      sound.setOnPlaybackStatusUpdate((ps) => {
        if (ps.isLoaded && ps.didJustFinish) {
          onPlaybackDone();
        }
      });

      await sound.playAsync();
    } catch (err) {
      busyRef.current = false;
      if (mountedRef.current) {
        setAppState(AppState.IDLE);
        await startMonitoring();
      }
    }
  }

  async function onPlaybackDone() {
    try {
      if (soundRef.current) {
        await soundRef.current.unloadAsync();
        soundRef.current = null;
      }
    } catch {}

    if (mountedRef.current) {
      setAppState(AppState.CHECK);
      setTimeout(() => {
        busyRef.current = false;
        if (mountedRef.current) {
          setAppState(AppState.IDLE);
          setTimeout(() => {
            if (mountedRef.current) startMonitoring();
          }, 200);
        }
      }, 1500);
    }
  }

  return { appState, error };
}
