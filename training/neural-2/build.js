/* node build.js out=../../js/brain-2.js any=net.json redwood=net.json ... : packs trained networks into the file the game loads */
const fs = require('fs'), a = Object.fromEntries(process.argv.slice(2).map(x => x.split('='))), { out, ...nets } = a;
const rows = Object.entries(nets).map(([id, file]) => { const { sizes, data } = JSON.parse(fs.readFileSync(file)); return `  ${id}: { sizes: [${sizes.join(', ')}], data: '${data}' }`; });
fs.writeFileSync(out, `/* What the second neural drivers learnt (made by training/neural-2/build.js; neural.js reads it). One network for each course, by its id. */\nglobalThis.Brain2 = {\n${rows.join(',\n')}\n};\n`);
