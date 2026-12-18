// Baut die 3D-Killcam zu src/kc3d.min.js (global KC3D)
require('esbuild').buildSync({ entryPoints: [__dirname + '/killcam3d.js'], bundle: true, minify: true, format: 'iife', globalName: 'KC3D', target: 'es2020', outfile: __dirname + '/../src/kc3d.min.js', legalComments: 'none' });
console.log('ok');
