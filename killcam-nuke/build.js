// Bündelt die Szene (src/main.js) und das Probe-Skript für Entwicklungstests
const esbuild = require('esbuild');
const which = process.argv[2] || 'all';
const common = { bundle: true, format: 'iife', target: 'es2022', logLevel: 'warning' };
if (which === 'all' || which === 'main') esbuild.buildSync({ ...common, entryPoints: ['src/main.js'], outfile: 'dist/bundle.js' });
if (which === 'all' || which === 'probe') esbuild.buildSync({ ...common, entryPoints: ['src/probe.js'], outfile: 'dist/probe.js' });
if (which === 'stange') esbuild.buildSync({ ...common, entryPoints: ['src/stange/main.js'], outfile: 'dist/stange.js' });
if (which === 'folge2') esbuild.buildSync({ ...common, entryPoints: ['src/folge2/main.js'], outfile: 'dist/folge2.js' });
for (const f of ['folge4', 'folge5', 'folge6', 'folge7']) if (which === f) esbuild.buildSync({ ...common, entryPoints: ['src/' + f + '/main.js'], outfile: 'dist/' + f + '.js' });
if (which === 'folge1') esbuild.buildSync({ ...common, entryPoints: ['src/folge1/main.js'], outfile: 'dist/folge1.js' });
if (which === 'sonne') esbuild.buildSync({ ...common, entryPoints: ['src/sonne/main.js'], outfile: 'dist/sonne.js' });
console.log('built', which);
