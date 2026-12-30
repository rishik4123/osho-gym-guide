/* Rebuilds the 3D files after GUIDES_3D in js/data.js changes:
 *   js/player3d.js  the 3D player and three.js in one file
 *   js/clips.js     muscles, mistakes and the list of files to save offline
 *   models/         only the movements, bodies and machines the plan uses
 *
 *   git clone https://github.com/cihataykas/talktofit-3d-exercises /some/folder
 *   cp tools/3d/osho_moves.py /some/folder/motions/sets/z_osho.py
 *   (cd /some/folder && python3 motions/build.py set:z_osho)      our own movements; needs numpy
 *   cd tools/3d && npm install && npm run build -- /some/folder
 */
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const here = path.dirname(fileURLToPath(import.meta.url))
const app = path.resolve(here, '../..')
const lib = process.argv[2] && path.resolve(process.argv[2])
if (!lib || !fs.existsSync(path.join(lib, 'data/catalog.json'))) {
  console.error('Usage: npm run build -- <folder of talktofit-3d-exercises>')
  process.exit(1)
}

const guides = vm.runInNewContext(`${fs.readFileSync(path.join(app, 'js/data.js'), 'utf8')}\n;GUIDES_3D`)
const ids = [...new Set(Object.values(guides).flat().map((g) => g.clip))].sort()
const catalog = new Map(JSON.parse(fs.readFileSync(path.join(lib, 'data/catalog.json'), 'utf8')).map((e) => [e.id, e]))

const clips = {}
const files = { male: new Set(), female: new Set() }
for (const id of ids) {
  const entry = catalog.get(id)
  if (!entry) throw new Error(`"${id}" is not in the library. For osho-* movements, run motions/build.py first (see README)`)
  clips[id] = {
    muscles: entry.muscles.map((m) => [m.name, m.share]),
    mistakes: entry.mistakes.map((m) => [m.id, m.region, m.label])
  }
  for (const sex of ['male', 'female']) {
    const clip = `clips/${id}-${sex}.bin`
    const bytes = fs.readFileSync(path.join(lib, 'data', clip))
    const header = JSON.parse(bytes.subarray(8, bytes.readUInt32LE(4)).toString('utf8'))
    const gear = [header.prop, header.stationary, ...(header.pieces ?? []).map((p) => p[0]), ...(header.rigid ?? [])].filter(Boolean)
    const add = (f) => files[sex].add(f)
    add(clip)
    add(`skins/${sex}.jpg`)
    for (const f of [`rigs/${header.rig}`, ...gear.map((g) => `equipment/${g}`)]) { add(`${f}.json`); add(`${f}.bin`) }
  }
}

const models = path.join(app, 'models')
fs.rmSync(models, { recursive: true, force: true })
for (const f of new Set([...files.male, ...files.female])) {
  fs.mkdirSync(path.dirname(path.join(models, f)), { recursive: true })
  fs.copyFileSync(path.join(lib, 'data', f), path.join(models, f))
}
const license = (title, file) => `${title}\n\n${fs.readFileSync(file, 'utf8').trim()}\n`
fs.writeFileSync(path.join(models, 'LICENSES.txt'), [
  license('3D exercises, bodies and player: https://github.com/cihataykas/talktofit-3d-exercises', path.join(lib, 'LICENSE')),
  license('Gym machines (models/equipment/gym-*): https://github.com/devteamdrew/gym3d', path.join(lib, 'data/equipment/gym3d-LICENSE.txt')),
  license('three.js (inside js/player3d.js): https://threejs.org', path.join(here, 'node_modules/three/LICENSE')),
  'Muscles were checked against the MoveKit exercise database (https://github.com/movekit-dev/exercise-database), CC BY 4.0,\nhttps://creativecommons.org/licenses/by/4.0/. No MoveKit video or model is used.\n'
].join(`\n${'-'.repeat(72)}\n\n`))

const bytes = (set) => [...set].reduce((n, f) => n + fs.statSync(path.join(models, f)).size, 0)
const lines = Object.entries(clips).map(([id, c]) => `    '${id}': ${JSON.stringify(c)}`).join(',\n')
fs.writeFileSync(path.join(app, 'js/clips.js'), `/* Made by tools/3d/build.mjs. Do not edit by hand. */
'use strict';
const CLIPS_3D = {
  clips: {
${lines}
  },
  megabytes: ${JSON.stringify({ male: Math.round(bytes(files.male) / 1e6), female: Math.round(bytes(files.female) / 1e6) })},
  files: {
    male: ${JSON.stringify([...files.male])},
    female: ${JSON.stringify([...files.female])}
  }
};
`)

await build({
  entryPoints: [path.join(here, 'entry.ts')],
  outfile: path.join(app, 'js/player3d.js'),
  bundle: true, minify: true, format: 'esm', target: ['es2020', 'safari15'], legalComments: 'none',
  alias: { 'talktofit/player': path.join(lib, 'web/src/player/index.ts') },
  nodePaths: [path.join(here, 'node_modules')],
  banner: { js: '/* 3D player and three.js, both MIT. Licences: models/LICENSES.txt. Built by tools/3d/build.mjs. */' }
})
console.log(`${ids.length} movements, ${bytes(files.male) / 1e6} MB male, ${bytes(files.female) / 1e6} MB female`)
