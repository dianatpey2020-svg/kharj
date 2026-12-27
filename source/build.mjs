import { build } from 'esbuild'; import fs from 'fs'; import crypto from 'crypto';
await build({ entryPoints:['src/app.jsx'], bundle:true, minify:true, outfile:'dist/app.js', define:{'process.env.NODE_ENV':'"production"'}, jsx:'automatic', target:'safari16', legalComments:'eof' });
fs.copyFileSync('src/styles.css','dist/styles.css');
fs.copyFileSync('node_modules/vazirmatn/fonts/webfonts/Vazirmatn[wght].woff2','dist/Vazirmatn.woff2');
fs.writeFileSync('dist/index.html', `<!DOCTYPE html>
<html lang="fa" dir="rtl"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; manifest-src 'self'; worker-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="دخل و خرج من">
<title>دخل و خرج من</title><link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icon-180.png"><link rel="stylesheet" href="styles.css"></head>
<body><div id="root"></div><script src="app.js" defer></script></body></html>`);
fs.writeFileSync('dist/manifest.webmanifest', JSON.stringify({ name:'دخل و خرج من', short_name:'دخل و خرج من', lang:'fa', dir:'rtl', start_url:'./', scope:'./', display:'standalone', background_color:'#f4f4f1', theme_color:'#1f5fae', icons:[{src:'icon-512.png',sizes:'512x512',type:'image/png'}] }));
const h = crypto.createHash('sha256'); for (const f of fs.readdirSync('dist').filter(f => f !== 'sw.js').sort()) h.update(fs.readFileSync('dist/'+f));
fs.writeFileSync('dist/sw.js', fs.readFileSync('src/sw.js','utf8').replace('__V__', h.digest('hex').slice(0,10)));
