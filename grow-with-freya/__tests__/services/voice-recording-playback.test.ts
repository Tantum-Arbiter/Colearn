import { AppState } from 'react-native';
import { createAudioPlayer } from 'expo-audio';
import { voiceRecordingService } from '@/services/voice-recording-service';

jest.mock('expo-audio', () => ({ createAudioPlayer: jest.fn() }));

const play = jest.fn();
const remove = jest.fn();
let change: ((state: string) => void) | null = null;

function appIs(state: string) {
  Object.defineProperty(AppState, 'currentState', { configurable: true, value: state });
}

async function settle() {
  for (let turn = 0; turn < 5; turn += 1) await Promise.resolve();
}

describe('playing a recorded voice', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    change = null;
    (createAudioPlayer as jest.Mock).mockReturnValue({ play });
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
      change = listener as typeof change;

      return { remove } as unknown as ReturnType<typeof AppState.addEventListener>;
    });
  });

  afterEach(() => appIs('active'));

  it.each(['active', 'inactive'])('starts at once while the app is on screen (%s)', async (state) => {
    appIs(state);

    const player = await voiceRecordingService.playRecording('file://page-1.m4a');

    expect(player).toEqual({ play });
    expect(play).toHaveBeenCalledTimes(1);
  });

  it('waits for the family to come back when the page was turned just before they left', async () => {
    appIs('background');
    const playing = voiceRecordingService.playRecording('file://page-1.m4a');
    await settle();
    change?.('inactive');
    await settle();
    const whileAway = play.mock.calls.length;

    appIs('active');
    change?.('active');
    await playing;

    expect(whileAway).toBe(0);
    expect(play).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledTimes(1);
  });
});
