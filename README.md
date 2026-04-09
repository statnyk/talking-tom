# Talking Tom — React Native (Expo)

A "repeater" screen built on Expo — like Talking Tom. The animated character listens to your voice and plays it back with a higher pitch. No buttons — everything is voice-activated.

## How It Works

1. Screen opens — character idles (waving animation)
2. You start speaking — character automatically starts listening and recording
3. You stop — after ~1 second of silence, character plays back the recording with a higher-pitched voice
4. After playback — returns to idle and waits for the next input

## Setup

```bash
npm install
npx expo prebuild
npx expo run:ios   # or run:android
```

> **Note:** This app uses native modules (`rive-react-native`), so Expo Go is not supported. You need a dev build via `expo prebuild` + `expo run:ios/android`.

## Key Technical Decisions

### Voice Activity Detection (VAD)
Using `expo-av` recording with metering enabled. The microphone is always in "monitoring" mode — a recording runs continuously, and metering values (dB) are polled every 100ms. When the volume crosses `-25 dB`, we consider it speech. This avoids needing a separate VAD library and keeps the dependency count low.

### Silence Detection
After speech is detected, the system monitors for sustained silence (below `-40 dB` for ~1 second). A `setTimeout` is used to debounce short pauses in speech vs. actual silence. The timer resets whenever volume spikes above the threshold.

### Pitch Shifting
Using `expo-av`'s `Sound.setRateAsync(1.5, false)` — playback at 1.5x speed with pitch correction **disabled**. This naturally raises the pitch without needing FFmpeg or any audio processing library. Simple, zero-dependency solution.

### Audio Mode Switching (iOS)
On iOS, `allowsRecordingIOS` must be toggled between recording and playback. When recording, it's `true`; before playback, it's set to `false` so audio routes through the speaker instead of the earpiece.

### Rive Animation
Character animation from [Rive Community](https://rive.app/community/files/5628-11215-wave-hear-and-talk/) with three states (wave/hear/talk) controlled via state machine boolean inputs synchronized with the app state.

### Edge Cases Handled
- Very short recordings (< 400ms) are discarded
- Graceful cleanup on unmount (stop recording/playback)
- Permission denied state with user message
- Error recovery — on failure, returns to idle and restarts monitoring

## Architecture

```
App.tsx (Rive character + UI)
  └── useVoiceRecorder hook
        ├── Audio metering (VAD)
        ├── Recording management
        └── Pitch-shifted playback
```

## Tech Stack

- **Expo SDK 54** + TypeScript
- **rive-react-native** — animated character
- **expo-av** — audio recording, metering, and playback
