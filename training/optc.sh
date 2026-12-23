node -e 'const p=JSON.parse(require("fs").readFileSync("runs/hand_tune_clean.json")).p;console.log(Object.entries(p).map(e=>e.join("=")).join(" "))'
