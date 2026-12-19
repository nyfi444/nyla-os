// Starts the Firestore emulator (port 8287, Java from $JAVA_HOME, PATH or a
// JDK under ~/.local/share) and runs the rules tests against it.
// RULES_FILE=path tests another rules file (used to prove the tests fail on
// the rules from before Dec 18 2026).
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const env = { ...process.env };
if (spawnSync('java', ['-version'], { stdio: 'ignore' }).status !== 0 && !env.JAVA_HOME) {
  const base = join(homedir(), '.local', 'share');
  const jdk = existsSync(base) && readdirSync(base).filter(n => /^jdk-\d/.test(n)).sort().reverse()
    .map(d => [join(base, d, 'Contents', 'Home'), join(base, d)]).flat().find(h => existsSync(join(h, 'bin', 'java')));
  if (!jdk) { console.error('The Firestore emulator needs Java 11+. Set JAVA_HOME.'); process.exit(1); }
  env.JAVA_HOME = jdk; env.PATH = `${join(jdk, 'bin')}:${env.PATH}`;
}
const firebase = join(here, 'node_modules', '.bin', 'firebase');
const r = spawnSync(firebase, ['emulators:exec', '--only', 'firestore', '--project', 'nyla-os-rules-test',
  '--config', join(here, '..', '..', 'firebase.json'), `node --test ${join(here, 'pictures.test.mjs')} ${join(here, 'cloud.test.mjs')}`],
  { stdio: 'inherit', env, cwd: join(here, '..', '..') });
process.exit(r.status ?? 1);
