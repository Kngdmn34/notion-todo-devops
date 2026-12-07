import { resolveSecrets } from './config/secrets';
import { query } from './db/pool';

async function main() {
  await resolveSecrets();
  try {
    const result = await query('SELECT * FROM "Task"');
    console.log(JSON.stringify(result.rows, null, 2));
  } catch (e) {
    console.error(e);
  }
}
main();
