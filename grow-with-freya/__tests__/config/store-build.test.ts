/**
 * A store build with a key missing still opens and looks fine, but nobody can
 * subscribe or sign in. These settings are read from outside the code, so the
 * build itself has to refuse to go on without them.
 */

import { readFileSync } from 'fs';
import { join } from 'path';

const { checkStoreBuild, storeBuildProblems } = require('../../scripts/check-store-build') as {
  checkStoreBuild: (env: Record<string, string | undefined>, readSettings: () => unknown, print: (line: string) => void) => number;
  storeBuildProblems: (extra: unknown, platform: string | undefined) => string[];
};

const ROOT = join(__dirname, '..', '..');
const readJson = (name: string) => JSON.parse(readFileSync(join(ROOT, name), 'utf8'));

const COMPLETE = {
  gatewayUrl: 'https://api.earlyroots.co.uk',
  googleIosClientId: 'ios.apps.googleusercontent.com',
  googleAndroidClientId: 'android.apps.googleusercontent.com',
  googleWebClientId: 'web.apps.googleusercontent.com',
  appleClientId: 'com.growwithfreya.app',
  revenueCatAppleKey: 'appl_example',
  revenueCatGoogleKey: 'goog_example',
  e2e: false,
};

describe('What a store build must carry', () => {
  it.each(['ios', 'android'])('finds nothing wrong with a complete %s build', (platform) => {
    expect(storeBuildProblems(COMPLETE, platform)).toEqual([]);
  });

  it.each([
    ['ios', 'revenueCatAppleKey', 'EXPO_PUBLIC_RC_APPLE_KEY'],
    ['android', 'revenueCatGoogleKey', 'EXPO_PUBLIC_RC_GOOGLE_KEY'],
    ['ios', 'gatewayUrl', 'EXPO_PUBLIC_GATEWAY_URL'],
    ['android', 'gatewayUrl', 'EXPO_PUBLIC_GATEWAY_URL'],
    ['ios', 'googleIosClientId', 'EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID'],
    ['ios', 'appleClientId', 'EXPO_PUBLIC_APPLE_CLIENT_ID'],
    ['android', 'googleAndroidClientId', 'EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID'],
    ['ios', 'googleWebClientId', 'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID'],
    ['android', 'googleWebClientId', 'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID'],
  ])('on %s, misses %s whether it is absent, blank or only spaces', (platform, setting, variable) => {
    for (const value of [undefined, null, '', '   ']) {
      const problems = storeBuildProblems({ ...COMPLETE, [setting]: value }, platform);
      expect(problems).toHaveLength(1);
      expect(problems[0]).toContain(variable);
    }
  });

  it.each([
    ['ios', 'revenueCatGoogleKey'],
    ['ios', 'googleAndroidClientId'],
    ['android', 'revenueCatAppleKey'],
    ['android', 'googleIosClientId'],
    ['android', 'appleClientId'],
  ])('on %s, does not ask for %s, which only the other phone uses', (platform, setting) => {
    expect(storeBuildProblems({ ...COMPLETE, [setting]: '' }, platform)).toEqual([]);
  });

  it.each([
    ['ios', 'revenueCatAppleKey', 'goog_example'],
    ['android', 'revenueCatGoogleKey', 'appl_example'],
    ['ios', 'revenueCatAppleKey', 'test_example'],
    ['android', 'revenueCatGoogleKey', 'sk_example'],
  ])('on %s, refuses the wrong kind of key and never prints it', (platform, setting, value) => {
    const problems = storeBuildProblems({ ...COMPLETE, [setting]: value }, platform);

    expect(problems).toHaveLength(1);
    expect(problems.join()).not.toContain(value);
  });

  it.each([
    'http://localhost:8080',
    'https://localhost',
    'https://127.0.0.1',
    'https://192.168.1.20',
    'https://10.0.2.2',
    'http://api.earlyroots.co.uk',
    'api.earlyroots.co.uk',
    'https://172.20.10.2',
    'https://169.254.10.1',
    'https://203.0.113.7',
    'https://[fe80::1]',
    'https://coles-mac.local',
    'https://gateway',
    'https://api.earlyroots.co.uk/',
    'https://api.earlyroots.co.uk/v1',
    'https://api.earlyroots.co.uk\n',
  ])('refuses the server address %s', (gatewayUrl) => {
    expect(storeBuildProblems({ ...COMPLETE, gatewayUrl }, 'ios')).toHaveLength(1);
  });

  it.each([
    ['ios', 'revenueCatAppleKey', 'EXPO_PUBLIC_RC_APPLE_KEY'],
    ['android', 'revenueCatGoogleKey', 'EXPO_PUBLIC_RC_GOOGLE_KEY'],
    ['ios', 'googleIosClientId', 'EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID'],
    ['android', 'googleAndroidClientId', 'EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID'],
    ['ios', 'googleWebClientId', 'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID'],
    ['ios', 'appleClientId', 'EXPO_PUBLIC_APPLE_CLIENT_ID'],
  ] as const)('on %s, refuses %s with a stray space or line break, since the app ships it as it is', (platform, setting, variable) => {
    for (const value of [`${COMPLETE[setting]}\n`, ` ${COMPLETE[setting]}`]) {
      const problems = storeBuildProblems({ ...COMPLETE, [setting]: value }, platform);
      expect(problems).toHaveLength(1);
      expect(problems[0]).toContain(variable);
    }
  });

  it.each([
    ['ios', 'googleIosClientId'],
    ['android', 'googleAndroidClientId'],
    ['android', 'googleWebClientId'],
  ])('on %s, refuses a %s that is not a Google client id', (platform, setting) => {
    expect(storeBuildProblems({ ...COMPLETE, [setting]: 'com.growwithfreya.app' }, platform)).toHaveLength(1);
  });

  it('refuses a test build and one carrying the sandbox', () => {
    expect(storeBuildProblems({ ...COMPLETE, e2e: true }, 'ios').join()).toContain('EXPO_PUBLIC_E2E');
    expect(storeBuildProblems({ ...COMPLETE, sandbox: 'http://localhost:8765' }, 'ios').join()).toContain('EXPO_PUBLIC_SANDBOX');
  });

  it('names every problem at once', () => {
    expect(storeBuildProblems(undefined, 'ios')).toHaveLength(5);
  });

  it.each([undefined, '', 'web'])('refuses to pass a platform it does not know (%s)', (platform) => {
    expect(storeBuildProblems(COMPLETE, platform)).toHaveLength(1);
  });
});

describe('The check inside an Expo build', () => {
  const run = (env: Record<string, string | undefined>, settings: unknown) => {
    const lines: string[] = [];
    const read = jest.fn(() => settings);
    const code = checkStoreBuild(env, read, (line) => lines.push(line));
    return { code, read, text: lines.join('\n') };
  };

  it('stops a store build that lacks a key and says which', () => {
    const { code, text } = run(
      { EAS_BUILD_PROFILE: 'production', EAS_BUILD_PLATFORM: 'ios' },
      { ...COMPLETE, revenueCatAppleKey: '' }
    );

    expect(code).toBe(1);
    expect(text).toContain('EXPO_PUBLIC_RC_APPLE_KEY');
  });

  it('lets a complete store build go on', () => {
    expect(run({ EAS_BUILD_PROFILE: 'production', EAS_BUILD_PLATFORM: 'android' }, COMPLETE).code).toBe(0);
  });

  it.each(['development', 'development-local', 'preview', undefined])('leaves a %s build alone', (profile) => {
    const { code, read } = run({ EAS_BUILD_PROFILE: profile, EAS_BUILD_PLATFORM: 'ios' }, {});

    expect(code).toBe(0);
    expect(read).not.toHaveBeenCalled();
  });

  it('is run by Expo in every build, once the packages are in', () => {
    expect(readJson('package.json').scripts['eas-build-post-install']).toBe('node scripts/check-store-build.js');
  });
});

describe('The build settings kept in eas.json', () => {
  const profiles = Object.entries(readJson('eas.json').build) as [string, { env?: Record<string, string> }][];

  it.each(profiles)('%s leaves no value blank, which could hide the one in the Expo dashboard', (_name, { env }) => {
    const blank = Object.entries(env ?? {}).filter(([, value]) => value.trim() === '').map(([name]) => name);

    expect(blank).toEqual([]);
  });

  it.each([['ios', 'EXPO_PUBLIC_RC_APPLE_KEY'], ['android', 'EXPO_PUBLIC_RC_GOOGLE_KEY']])(
    'give an %s store build everything but its RevenueCat key, which is set in the Expo dashboard',
    (platform, variable) => {
      const env = readJson('eas.json').build.production.env;
      const extra = {
        gatewayUrl: env.EXPO_PUBLIC_GATEWAY_URL,
        googleIosClientId: env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
        googleAndroidClientId: env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
        googleWebClientId: env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
        appleClientId: env.EXPO_PUBLIC_APPLE_CLIENT_ID,
        revenueCatAppleKey: env.EXPO_PUBLIC_RC_APPLE_KEY ?? 'appl_dashboard',
        revenueCatGoogleKey: env.EXPO_PUBLIC_RC_GOOGLE_KEY ?? 'goog_dashboard',
      };

      expect(storeBuildProblems(extra, platform)).toEqual([]);
      expect(storeBuildProblems({ ...extra, revenueCatAppleKey: '', revenueCatGoogleKey: '' }, platform).join()).toContain(variable);
    }
  );

  it('call the store build production, the name the check looks for', () => {
    expect(profiles.map(([name]) => name)).toContain('production');
  });
});
