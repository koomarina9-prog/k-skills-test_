// .env 파일을 읽어 process.env에 넣는다 (외부 패키지 없이)
const fs = require("fs"), path = require("path");
const f = path.join(__dirname, ".env");
if (fs.existsSync(f)) {
  for (const line of fs.readFileSync(f, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
module.exports = process.env;
