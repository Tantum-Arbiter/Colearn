const { execFileSync } = require('child_process');
const { join } = require('path');

const PUBLIC_HOST = /^(?!.*\.(local|localhost|internal|test)$)([a-z0-9-]+\.)+[a-z]{2,}$/;
const GOOGLE_CLIENT_ID = /^[^\s]+\.apps\.googleusercontent\.com$/;
const APPLE_CLIENT_ID = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i;

const STORE_KEYS = {
  ios: { setting: 'revenueCatAppleKey', variable: 'EXPO_PUBLIC_RC_APPLE_KEY', kind: /^appl_\S+$/, start: 'appl_' },
  android: { setting: 'revenueCatGoogleKey', variable: 'EXPO_PUBLIC_RC_GOOGLE_KEY', kind: /^goog_\S+$/, start: 'goog_' },
};

const SIGN_IN_IDS = {
  ios: [
    { setting: 'googleIosClientId', variable: 'EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID', kind: GOOGLE_CLIENT_ID },
    { setting: 'appleClientId', variable: 'EXPO_PUBLIC_APPLE_CLIENT_ID', kind: APPLE_CLIENT_ID },
  ],
  android: [{ setting: 'googleAndroidClientId', variable: 'EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID', kind: GOOGLE_CLIENT_ID }],
};

function isBlank(value) {
  return typeof value !== 'string' || value.trim() === '';
}

function isPublicServer(address) {
  try {
    const { protocol, hostname, origin } = new URL(address);
    return protocol === 'https:' && PUBLIC_HOST.test(hostname) && address === origin;
  } catch {
    return false;
  }
}

function storeBuildProblems(extra, platform) {
  const settings = extra ?? {};
  const storeKey = STORE_KEYS[platform];
  if (!storeKey) return [`EAS_BUILD_PLATFORM is not ios or android, so this build cannot be checked.`];

  const problems = [];

  const key = settings[storeKey.setting];
  if (isBlank(key)) {
    problems.push(`${storeKey.variable} is missing: nobody could subscribe.`);
  } else if (!storeKey.kind.test(key)) {
    problems.push(`${storeKey.variable} is not a RevenueCat key for this store: it starts with ${storeKey.start} and has no spaces.`);
  }

  if (isBlank(settings.gatewayUrl)) {
    problems.push('EXPO_PUBLIC_GATEWAY_URL is missing: the app would look for its server on the phone itself.');
  } else if (!isPublicServer(settings.gatewayUrl)) {
    problems.push('EXPO_PUBLIC_GATEWAY_URL is not a public https address on its own, with nothing after the name.');
  }

  const webClientId = { setting: 'googleWebClientId', variable: 'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID', kind: GOOGLE_CLIENT_ID };
  for (const { setting, variable, kind } of [webClientId, ...SIGN_IN_IDS[platform]]) {
    if (isBlank(settings[setting])) {
      problems.push(`${variable} is missing: sign-in would not work.`);
    } else if (!kind.test(settings[setting])) {
      problems.push(`${variable} is not the right kind of id: sign-in would not work.`);
    }
  }

  if (settings.e2e) problems.push('EXPO_PUBLIC_E2E is on: this is a test build.');
  if (!isBlank(settings.sandbox)) problems.push('EXPO_PUBLIC_SANDBOX is set: the story-game sandbox must not ship.');

  return problems;
}

function readShippedSettings() {
  const cli = require.resolve('expo/bin/cli');
  const output = execFileSync(process.execPath, [cli, 'config', '--type', 'public', '--json'], {
    cwd: join(__dirname, '..'),
    env: { ...process.env, NODE_ENV: 'production' },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  return JSON.parse(output.slice(output.indexOf('{'))).extra;
}

function checkStoreBuild(env, readSettings, print) {
  if (env.EAS_BUILD_PROFILE !== 'production') {
    print(`Not a store build (${env.EAS_BUILD_PROFILE ?? 'no profile'}), so its store settings are not checked.`);
    return 0;
  }

  const problems = storeBuildProblems(readSettings(), env.EAS_BUILD_PLATFORM);
  if (problems.length === 0) {
    print('Store build settings are all present.');
    return 0;
  }

  print('This store build is stopped, because the app would not work for families:');
  problems.forEach((problem) => print(`  - ${problem}`));
  print('Set the values in the Expo dashboard (Environment variables, production) or eas.json, then build again.');
  return 1;
}

if (require.main === module) {
  process.exitCode = checkStoreBuild(process.env, readShippedSettings, (line) => console.log(line));
}

module.exports = { checkStoreBuild, storeBuildProblems };
