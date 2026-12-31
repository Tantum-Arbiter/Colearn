import { AppState } from 'react-native';

export function untilOnScreen(): Promise<void> {
  if (AppState.currentState !== 'background') return Promise.resolve();

  return new Promise((resolve) => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      subscription.remove();
      resolve();
    });
  });
}
