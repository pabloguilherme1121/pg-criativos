require('./catalogo.cjs')
require('esbuild').buildSync({stdin:{contents:"import {put} from '@vercel/blob/client';window.sendPrivate=put",resolveDir:process.cwd()},platform:'browser',bundle:true,minify:true,outfile:'public/blob.js'})
