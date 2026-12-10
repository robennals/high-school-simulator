/**
 * Run one of a variant's headless scripts (src/variants/<id>/headless): the script's name, then its own
 * arguments, with `--variant <id>` anywhere to pick the variant (the default is the first one listed).
 *   node --import tsx src/headless/variant.ts cards-play --variant dice --seeds 4
 */
import { variantById } from '../variants';

const args = process.argv.slice(2);
const at = args.indexOf('--variant');
const id = at >= 0 ? (args.splice(at, 2)[1] ?? null) : null;
const [script, ...rest] = args;
const entry = variantById(id);
if (id && entry.id !== id) throw new Error(`No variant called "${id}"`);
// The script reads its own arguments from process.argv, as if it had been run directly.
process.argv = [process.argv[0], script, ...rest];
console.log(`Variant: ${entry.name}`);
await import(`../variants/${entry.id}/headless/${script}.ts`);
