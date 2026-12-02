/* QA 1.8.0 v2: staging/production Firebase isolation (commit 73978d1).
 * app.config.ts must give production-type builds the production bundle id + plist, give the
 * qa-simulator (APP_ENV=staging) build its own bundle id and the staging project, and refuse to
 * build whenever the two get crossed. It must NOT throw for a production build whose FIREBASE_*
 * come from EAS env vars and are not visible when the config is resolved locally. */
import type { ExpoConfig } from 'expo/config';

const KEYS = [
  'APP_ENV',
  'FIREBASE_API_KEY',
  'FIREBASE_AUTH_DOMAIN',
  'FIREBASE_PROJECT_ID',
  'FIREBASE_STORAGE_BUCKET',
  'FIREBASE_MESSAGING_SENDER_ID',
  'FIREBASE_APP_ID',
] as const;
const STAGING_KEYS = KEYS.slice(1).map((k) => `STAGING_${k}`);
const ALL_KEYS = [...KEYS, ...STAGING_KEYS];

/** Staging builds read STAGING_FIREBASE_* (so production FIREBASE_* secrets on EAS can't collide). */
function asStaging(o: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(o).map(([k, v]) => [k.startsWith('FIREBASE_') ? `STAGING_${k}` : k, v]),
  );
}

const PROD = {
  FIREBASE_API_KEY: 'AIzaFakeProd',
  FIREBASE_AUTH_DOMAIN: 'nailexams-prod.firebaseapp.com',
  FIREBASE_PROJECT_ID: 'nailexams-prod',
  FIREBASE_STORAGE_BUCKET: 'nailexams-prod.firebasestorage.app',
  FIREBASE_MESSAGING_SENDER_ID: '100',
  FIREBASE_APP_ID: '1:100:web:aaa',
};
const STAGING = {
  FIREBASE_API_KEY: 'AIzaFakeStaging',
  FIREBASE_AUTH_DOMAIN: 'nailexams-staging.firebaseapp.com',
  FIREBASE_PROJECT_ID: 'nailexams-staging',
  FIREBASE_STORAGE_BUCKET: 'nailexams-staging.firebasestorage.app',
  FIREBASE_MESSAGING_SENDER_ID: '200',
  FIREBASE_APP_ID: '1:200:web:bbb',
};

const eas = require('../eas.json') as {
  build: Record<string, { env?: Record<string, string>; extends?: string }>;
  submit: Record<string, unknown>;
};

/** Profile env with `extends` resolved (child wins), as EAS does. */
function profileEnv(name: string): Record<string, string> {
  const p = eas.build[name];
  return { ...(p.extends ? profileEnv(p.extends) : {}), ...(p.env ?? {}) };
}

const saved: Record<string, string | undefined> = {};
beforeEach(() => {
  for (const k of ALL_KEYS) {
    saved[k] = process.env[k];
    delete process.env[k];
  }
});
afterEach(() => {
  for (const k of ALL_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

function loadConfig(env: Record<string, string>): ExpoConfig {
  Object.assign(process.env, env);
  let cfg: ExpoConfig | undefined;
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('../app.config') as { default: () => ExpoConfig };
    cfg = mod.default();
  });
  return cfg as ExpoConfig;
}

describe('production-type profiles get production Firebase and the App Store identity', () => {
  it.each(['production', 'preview', 'development'])('%s profile + production values', (name) => {
    const cfg = loadConfig({ ...profileEnv(name), ...PROD });
    expect(cfg.ios?.bundleIdentifier).toBe('com.gurolerdogan.nailexams');
    expect(cfg.ios?.googleServicesFile).toBe('./GoogleService-Info.plist');
    expect(cfg.name).toBe('NailExams');
    expect(cfg.scheme).toBe('nailexams');
    expect((cfg.extra as { firebase: { projectId: string } }).firebase.projectId).toBe(
      'nailexams-prod',
    );
  });

  it('production does not throw when FIREBASE_* are EAS server vars not visible locally', () => {
    expect(() => loadConfig({ ...profileEnv('production') })).not.toThrow();
  });

  it.each(['production', 'preview', 'development'])(
    '%s profile refuses the staging project',
    (name) => {
      expect(() => loadConfig({ ...profileEnv(name), ...STAGING })).toThrow(
        /must not use the staging Firebase project/,
      );
    },
  );

  it('no production-type profile sets APP_ENV=staging or hard-codes FIREBASE_* values', () => {
    for (const name of ['production', 'preview', 'development']) {
      const env = profileEnv(name);
      expect(env.APP_ENV).not.toBe('staging');
      expect(Object.keys(env).filter((k) => k.startsWith('FIREBASE_'))).toEqual([]);
    }
  });
});

describe('qa-simulator (staging) never reaches production', () => {
  it('eas.json: qa-simulator is APP_ENV=staging, sets all six STAGING_FIREBASE_* (no FIREBASE_*) and has no submit profile', () => {
    const env = profileEnv('qa-simulator');
    expect(env.APP_ENV).toBe('staging');
    for (const k of STAGING_KEYS) expect(env[k]).toBeTruthy();
    expect(Object.keys(env).filter((k) => k.startsWith('FIREBASE_'))).toEqual([]);
    expect(eas.submit['qa-simulator']).toBeUndefined();
  });

  it('eas.json as committed: throws while PASTE_ placeholders remain, else resolves to the staging project', () => {
    const env = profileEnv('qa-simulator');
    if (env.STAGING_FIREBASE_PROJECT_ID.startsWith('PASTE_')) {
      expect(() => loadConfig(env)).toThrow(/missing or placeholders/); // by design until the founder fills them
    } else {
      const cfg = loadConfig(env);
      expect((cfg.extra as { firebase: { projectId: string } }).firebase.projectId).toContain(
        'staging',
      );
      expect(cfg.ios?.bundleIdentifier).toBe('com.gurolerdogan.nailexams.staging');
    }
  });

  it('throws when staging has no Firebase values at all', () => {
    expect(() => loadConfig({ APP_ENV: 'staging' })).toThrow(/missing or placeholders/);
  });

  it('staging ignores FIREBASE_* entirely (staging values under the old names are not enough)', () => {
    expect(() => loadConfig({ APP_ENV: 'staging', ...STAGING })).toThrow(/missing or placeholders/);
  });

  // EAS build server: the preview environment's production FIREBASE_* secrets are loaded next to the
  // qa-simulator profile env. Staging must use its own names and still resolve to the staging project.
  it('staging with production FIREBASE_* secrets also present (as on EAS) uses the staging project', () => {
    const cfg = loadConfig({ ...PROD, ...profileEnv('qa-simulator') });
    const fb = (cfg.extra as { firebase: { projectId: string; apiKey: string } }).firebase;
    expect(fb.projectId).toContain('staging');
    expect(fb.apiKey).not.toBe(PROD.FIREBASE_API_KEY);
    expect(cfg.ios?.bundleIdentifier).toBe('com.gurolerdogan.nailexams.staging');
  });

  it('throws when staging is given the production project', () => {
    expect(() => loadConfig({ APP_ENV: 'staging', ...asStaging(PROD) })).toThrow(
      /must use the staging Firebase project/,
    );
  });

  it('with real staging values: own bundle id, name and scheme, no production plist', () => {
    const cfg = loadConfig({ ...profileEnv('qa-simulator'), ...asStaging(STAGING) });
    expect(cfg.ios?.bundleIdentifier).toBe('com.gurolerdogan.nailexams.staging');
    expect(cfg.ios?.googleServicesFile).toBeUndefined();
    expect(cfg.name).toBe('NailExams (QA)');
    expect(cfg.scheme).toBe('nailexams-staging');
    expect((cfg.extra as { appEnv: string }).appEnv).toBe('staging');
  });

  // QA 1.8.0 v2, bug 1: Firebase Auth routes by apiKey, so every value must belong to the
  // staging project, and the production plist's apiKey / sender id / appId are refused.
  it('throws when a staging projectId is mixed with production apiKey/authDomain/appId', () => {
    expect(() =>
      loadConfig(
        asStaging({ ...PROD, APP_ENV: 'staging', FIREBASE_PROJECT_ID: 'nailexams-staging' }),
      ),
    ).toThrow();
  });

  it('throws when staging values are consistent but reuse the production plist apiKey or appId', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const plist = require('fs').readFileSync(
      require('path').join(__dirname, '..', 'GoogleService-Info.plist'),
      'utf8',
    ) as string;
    const get = (k: string) =>
      (plist.match(new RegExp(`<key>${k}</key>\\s*<string>([^<]*)</string>`)) ?? [])[1] as string;
    expect(get('API_KEY')).toBeTruthy();
    expect(() =>
      loadConfig(asStaging({ ...STAGING, APP_ENV: 'staging', FIREBASE_API_KEY: get('API_KEY') })),
    ).toThrow(/production Firebase apiKey/);
    const sender = get('GCM_SENDER_ID');
    expect(() =>
      loadConfig(
        asStaging({
          ...STAGING,
          APP_ENV: 'staging',
          FIREBASE_MESSAGING_SENDER_ID: sender,
          FIREBASE_APP_ID: get('GOOGLE_APP_ID'),
        }),
      ),
    ).toThrow(/production Firebase apiKey/);
  });

  it.each([
    ['FIREBASE_AUTH_DOMAIN', 'nailexams-prod.firebaseapp.com'],
    ['FIREBASE_STORAGE_BUCKET', 'nailexams-prod.firebasestorage.app'],
    ['FIREBASE_APP_ID', '1:100:web:aaa'],
  ])('throws when staging %s belongs to another project', (key, value) => {
    expect(() => loadConfig(asStaging({ ...STAGING, APP_ENV: 'staging', [key]: value }))).toThrow(
      /don't match project/,
    );
  });

  it('production refuses a staging authDomain even with the production projectId', () => {
    expect(() =>
      loadConfig({
        ...PROD,
        APP_ENV: 'production',
        FIREBASE_AUTH_DOMAIN: 'nailexams-staging.firebaseapp.com',
      }),
    ).toThrow(/must not use the staging/);
  });

  it('production refuses values from two different projects', () => {
    expect(() =>
      loadConfig({
        ...PROD,
        APP_ENV: 'production',
        FIREBASE_STORAGE_BUCKET: 'other.firebasestorage.app',
      }),
    ).toThrow(/don't match project/);
  });
});
