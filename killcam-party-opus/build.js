// Bündelt die Szene nach dist/bundle.js
require('esbuild').buildSync({ bundle: true, format: 'iife', target: 'es2022', logLevel: 'warning', entryPoints: ['src/main.js'], outfile: 'dist/bundle.js' });
console.log('built');
