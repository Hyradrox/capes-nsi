// @ts-check
import { run } from './harness.js';
import './stats.test.js';
import './backup.test.js';
import './markdown.test.js';
import './router.test.js';
import { TEST_DB } from './db.test.js';
import './content.test.js';
import './screens.test.js';
import { useDatabase } from '../src/db/db.js';

// Tests Python réels (téléchargent Pyodide) : seulement avec ?python=1.
if (new URLSearchParams(location.search).has('python')) await import('./python.test.js');

await run();
// Ferme puis supprime la base jetable des tests (les données réelles ne sont jamais touchées).
await useDatabase('capes-nsi-tests-termines');
indexedDB.deleteDatabase(TEST_DB);
