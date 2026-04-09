import { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Rive, { Fit, RiveRef } from 'rive-react-native';
import { useVoiceRecorder, AppState } from './hooks/useVoiceRecorder';

const STATE_MACHINE_NAME = 'State Machine 1';

const STATUS_TEXT: Record<AppState, string> = {
  [AppState.REQUESTING_PERMISSION]: 'Requesting microphone access...',
  [AppState.PERMISSION_DENIED]: 'Microphone access denied. Please enable in Settings.',
  [AppState.IDLE]: 'Say something!',
  [AppState.LISTENING]: 'Listening...',
  [AppState.TALKING]: 'Playing back...',
  [AppState.CHECK]: 'Done!',
};

export default function App() {
  const riveRef = useRef<RiveRef>(null);
  const { appState, error } = useVoiceRecorder();

  useEffect(() => {
    if (!riveRef.current) return;

    switch (appState) {
      case AppState.IDLE:
        riveRef.current.setInputState(STATE_MACHINE_NAME, 'Hear', false);
        riveRef.current.setInputState(STATE_MACHINE_NAME, 'Talk', false);
        riveRef.current.setInputState(STATE_MACHINE_NAME, 'Check', false);
        break;
      case AppState.LISTENING:
        riveRef.current.setInputState(STATE_MACHINE_NAME, 'Hear', true);
        riveRef.current.setInputState(STATE_MACHINE_NAME, 'Talk', false);
        break;
      case AppState.TALKING:
        riveRef.current.setInputState(STATE_MACHINE_NAME, 'Hear', false);
        riveRef.current.setInputState(STATE_MACHINE_NAME, 'Talk', true);
        riveRef.current.setInputState(STATE_MACHINE_NAME, 'Check', false);
        break;
      case AppState.CHECK:
        riveRef.current.setInputState(STATE_MACHINE_NAME, 'Hear', false);
        riveRef.current.setInputState(STATE_MACHINE_NAME, 'Talk', false);
        riveRef.current.setInputState(STATE_MACHINE_NAME, 'Check', true);
        break;
    }
  }, [appState]);

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      <View style={styles.characterContainer}>
        <Rive
          ref={riveRef}
          source={require('./assets/character.riv')}
          stateMachineName={STATE_MACHINE_NAME}
          fit={Fit.Contain}
          autoplay
          style={styles.character}
          onStateChanged={() => {}}
          onError={() => {}}
        />
      </View>

      <View style={styles.statusContainer}>
        <View
          style={[
            styles.statusDot,
            appState === AppState.LISTENING && styles.statusDotListening,
            appState === AppState.TALKING && styles.statusDotTalking,
          ]}
        />
        <Text style={styles.statusText}>{STATUS_TEXT[appState]}</Text>
        {error && <Text style={styles.errorText}>{error}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#D5E2EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  characterContainer: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  character: {
    width: '100%',
    height: '100%',
  },
  statusContainer: {
    paddingBottom: 60,
    alignItems: 'center',
    gap: 8,
  },
  statusDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#4a4a6a',
  },
  statusDotListening: {
    backgroundColor: '#4ade80',
  },
  statusDotTalking: {
    backgroundColor: '#f472b6',
  },
  statusText: {
    color: '#a0a0c0',
    fontSize: 16,
    fontWeight: '500',
  },
  errorText: {
    color: '#f87171',
    fontSize: 14,
    marginTop: 4,
  },
});
