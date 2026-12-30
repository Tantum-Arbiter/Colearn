import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { androidTarget, chooseDevice, iosTarget, parseAdbDevices, parseAppleDevices, withAppId } from '../lib/devices.ts';
import type { Run } from '../lib/devices.ts';

const APP = {
  name: 'Early Roots', ios: { id: 'com.growwithfreya.app', scheme: 'com.growwithfreya.app' },
  android: { id: 'com.growwithfreya.app', scheme: 'growwithfreya' }, seed: 'e2e=1&tier=free', scenarios: ['app-tour'], budgets: {},
};

function recorder(result: { ok: boolean; stdout?: string } = { ok: true }): { run: Run; calls: string[][] } {
  const calls: string[][] = [];
  return { calls, run: async (command, args) => { calls.push([command, ...args]); return { ok: result.ok, stdout: result.stdout ?? '', stderr: '' }; } };
}

describe('starting the app', () => {
  it('starts an iPhone app fresh with the link', async () => {
    const { run, calls } = recorder();

    await iosTarget({ id: 'UDID', name: 'iPhone 11', platform: 'ios', ready: true, simulator: false }, APP, run).launch('perf=app-tour&perfId=a');

    assert.deepEqual(calls, [['xcrun', 'devicectl', 'device', 'process', 'launch', '--device', 'UDID', '--terminate-existing',
      '--payload-url', 'com.growwithfreya.app://?perf=app-tour&perfId=a', 'com.growwithfreya.app']]);
  });

  it('quotes the link for Android, whose shell would cut it at the first ampersand', async () => {
    const { run, calls } = recorder();

    await androidTarget({ id: 'R5C', name: 'SM-S911B', platform: 'android', ready: true, simulator: false }, APP, run).launch('perf=app-tour&perfId=a');

    assert.deepEqual(calls, [
      ['adb', '-s', 'R5C', 'shell', 'am', 'force-stop', 'com.growwithfreya.app'],
      ['adb', '-s', 'R5C', 'shell', "am start -W -a android.intent.action.VIEW -d 'growwithfreya://?perf=app-tour&perfId=a' com.growwithfreya.app"],
    ]);
  });

  it('says what went wrong when the app will not start', async () => {
    const { run } = recorder({ ok: false });

    await assert.rejects(iosTarget({ id: 'UDID', name: 'iPhone 11', platform: 'ios', ready: true, simulator: false }, APP, run).launch('perf=a'), /iPhone 11/);
  });
});

describe('fetching a session', () => {
  it('copies one file out of the iPhone app', async () => {
    const { run, calls } = recorder();

    assert.equal(await iosTarget({ id: 'UDID', name: 'iPhone 11', platform: 'ios', ready: true, simulator: false }, APP, run).fetch('a1', '/out/a1.jsonl'), null);

    assert.deepEqual(calls[0], ['xcrun', 'devicectl', 'device', 'copy', 'from', '--device', 'UDID', '--domain-type', 'appDataContainer',
      '--domain-identifier', 'com.growwithfreya.app', '--source', 'Documents/perf/a1.jsonl', '--destination', '/out/a1.jsonl']);
  });

  it('takes it out of a simulator\'s folder on the Mac, which has no file transfer', async () => {
    const calls: string[][] = [];
    const run: Run = async (command, args) => {
      calls.push([command, ...args]);
      return { ok: true, stdout: args.includes('get_app_container') ? '/sims/data\n' : '', stderr: '' };
    };

    await iosTarget({ id: 'SIM', name: 'iPhone 16 Pro', platform: 'ios', ready: true, simulator: true }, APP, run).fetch('a1', '/out/a1.jsonl');

    assert.deepEqual(calls, [
      ['xcrun', 'simctl', 'get_app_container', 'SIM', 'com.growwithfreya.app', 'data'],
      ['cp', '/sims/data/Documents/perf/a1.jsonl', '/out/a1.jsonl'],
    ]);
  });

  it('hands back the reason when the copy fails', async () => {
    const run: Run = async () => ({ ok: false, stdout: '', stderr: 'Transfer Files is not supported\n' });

    assert.equal(await iosTarget({ id: 'U', name: 'iPhone', platform: 'ios', ready: true, simulator: false }, APP, run).fetch('a1', '/x'), 'Transfer Files is not supported');
  });

  it('pulls it from the Android app\'s own folder', async () => {
    const { run, calls } = recorder();

    await androidTarget({ id: 'R5C', name: 'S23', platform: 'android', ready: true, simulator: false }, APP, run).fetch('a1', '/out/a1.jsonl');

    assert.deepEqual(calls[0], ['adb', '-s', 'R5C', 'pull', '/sdcard/Android/data/com.growwithfreya.app/files/perf/a1.jsonl', '/out/a1.jsonl']);
  });
});

describe('finding devices', () => {
  it('reads what adb lists, and which of them are usable', () => {
    const listed = 'List of devices attached\nR5C	device product:dm1q model:SM_S911B device:dm1q transport_id:1\nR5D	unauthorized usb:1\n\n';

    assert.deepEqual(parseAdbDevices(listed), [
      { id: 'R5C', name: 'SM S911B', platform: 'android', ready: true, simulator: false },
      { id: 'R5D', name: 'R5D', platform: 'android', ready: false, simulator: false },
    ]);
  });

  it('knows a simulator from a real device', () => {
    const device = (udid: string, reality: string | undefined, tunnelState: string) =>
      ({ hardwareProperties: { udid, reality }, deviceProperties: { name: udid }, connectionProperties: { tunnelState } });
    const listed = JSON.stringify({ result: { devices: [device('A', 'simulated', 'connected'), device('B', 'physical', 'unavailable'), device('C', undefined, 'disconnected')] } });

    assert.deepEqual(parseAppleDevices(listed).map(({ id, simulator, ready }) => [id, simulator, ready]), [['A', true, true], ['B', false, false], ['C', false, true]]);
  });

  it('reads nothing from an unexpected answer', () => {
    assert.deepEqual(parseAppleDevices('not json'), []);
    assert.deepEqual(parseAppleDevices('{}'), []);
  });

  const devices = [
    { id: 'U1', name: 'Sam’s iPad', platform: 'ios', ready: true, simulator: false },
    { id: 'U2', name: 'Sam’s iPad (2)', platform: 'ios', ready: true, simulator: false },
    { id: 'U3', name: 'iPhone (5)', platform: 'ios', ready: false, simulator: false },
  ] as const;

  it('takes an exact name over a partial one', () => {
    assert.equal(chooseDevice([...devices], 'Sam’s iPad').id, 'U1');
  });

  it('accepts a straight apostrophe and any case', () => {
    assert.equal(chooseDevice([...devices], "sam's ipad (2)").id, 'U2');
  });

  for (const [name, wanted, expected] of [
    ['a name that fits two devices', 'ipad', /more than one/],
    ['a device that is not there', 'pixel', /No device/],
    ['a device that is asleep or unplugged', 'iPhone (5)', /not available/],
    ['no name when there is a choice', undefined, /more than one/],
  ] as const) {
    it(`refuses ${name}`, () => {
      assert.throws(() => chooseDevice([...devices], wanted), expected);
    });
  }
});

describe('a test app with an id of its own', () => {
  it('keeps everything else about the app', () => {
    const underTest = withAppId(APP, 'com.growwithfreya.app.perf');

    assert.deepEqual(underTest.ios, { id: 'com.growwithfreya.app.perf', scheme: 'com.growwithfreya.app' });
    assert.deepEqual(underTest.android, { id: 'com.growwithfreya.app.perf', scheme: 'growwithfreya' });
    assert.equal(underTest.seed, APP.seed);
  });

  for (const id of ['', 'one-word', "com.x' ; reboot", 'com..x']) {
    it(`refuses "${id}", which is not an id`, () => {
      assert.throws(() => withAppId(APP, id), /not an app id/);
    });
  }
});
