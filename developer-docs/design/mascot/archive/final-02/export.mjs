// Writes each rig layer of an emotion as its own SVG: node export.mjs [emotion=neutral | all]
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';

const rig = createRequire(import.meta.url)('./rig.js');
const name = process.argv[2] ?? 'neutral';
const names = name === 'all' ? Object.keys(rig.EMOTIONS) : [name];
if (!names.every((n) => rig.EMOTIONS[n])) throw new Error(`Unknown emotion "${name}"`);

for (const n of names) {
  const params = rig.EMOTIONS[n].params;
  for (const mode of ['dark', 'day']) {
    const dir = new URL(`./export/${n}/${mode}/`, import.meta.url);
    mkdirSync(dir, { recursive: true });
    writeFileSync(new URL('composed.svg', dir), rig.render(params, { mode, id: 'wisp' }));
    for (const layer of rig.LAYERS) {
      writeFileSync(new URL(`${layer}.svg`, dir), rig.render(params, { mode, id: 'wisp', only: layer }));
    }
  }
}
console.log(`Wrote export/{${names.join(',')}}/{dark,day}/ (${rig.LAYERS.length + 1} files each)`);
