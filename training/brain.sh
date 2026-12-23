node -e "
const w=JSON.parse(require('fs').readFileSync('$1'));require('fs').writeFileSync('brain.new.js','/* The trained network\'s weights: '+w.length+' numbers, layer by layer (see driver.js). */\nglobalThis.Brain = ['+w.map(x=>+x.toFixed(3)).join(',')+'];\n')"
