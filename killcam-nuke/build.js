// Bündelt die Szene (src/main.js) und das Probe-Skript für Entwicklungstests
const esbuild = require('esbuild');
const which = process.argv[2] || 'all';
const common = { bundle: true, format: 'iife', target: 'es2022', logLevel: 'warning' };
if (which === 'all' || which === 'main') esbuild.buildSync({ ...common, entryPoints: ['src/main.js'], outfile: 'dist/bundle.js' });
if (which === 'all' || which === 'probe') esbuild.buildSync({ ...common, entryPoints: ['src/probe.js'], outfile: 'dist/probe.js' });
if (which === 'stange') esbuild.buildSync({ ...common, entryPoints: ['src/stange/main.js'], outfile: 'dist/stange.js' });
if (which === 'sonne') esbuild.buildSync({ ...common, entryPoints: ['src/sonne/main.js'], outfile: 'dist/sonne.js' });
console.log('built', which);
