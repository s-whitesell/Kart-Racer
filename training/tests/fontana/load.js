const fs = require('fs'), path = require('path'), vm = require('vm');
module.exports = dir => { const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8'), files = [...html.matchAll(/src="(js\/[^"]+)"/g)].map(m => m[1]);
  for (const f of files.slice(0, files.indexOf('js/engines/hothatch.js')).filter(f => !/brain/.test(f))) vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f }); };
