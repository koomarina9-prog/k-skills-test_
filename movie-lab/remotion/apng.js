// PNG 프레임들을 APNG(움직이는 PNG)로 묶는다. 외부 프로그램 없이 PNG 청크만 조립한다.
const zlib = require("zlib");
const SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const chunk = (type, data) => {
  const t = Buffer.from(type, "ascii"), len = Buffer.alloc(4), crc = Buffer.alloc(4);
  len.writeUInt32BE(data.length); crc.writeUInt32BE(zlib.crc32(Buffer.concat([t, data])) >>> 0);
  return Buffer.concat([len, t, data, crc]);
};
const parse = (buf) => {
  const out = []; let p = 8;
  while (p < buf.length) { const len = buf.readUInt32BE(p), type = buf.toString("ascii", p + 4, p + 8); out.push({ type, data: buf.subarray(p + 8, p + 8 + len) }); p += 12 + len; }
  return out;
};
module.exports = function apng(frames, fps = 30) {
  const parsed = frames.map(parse), ihdr = parsed[0].find(c => c.type === "IHDR").data;
  const w = ihdr.readUInt32BE(0), h = ihdr.readUInt32BE(4);
  const actl = Buffer.alloc(8); actl.writeUInt32BE(frames.length, 0); actl.writeUInt32BE(0, 4);   // 0 = 무한 반복
  const parts = [SIG, chunk("IHDR", ihdr), chunk("acTL", actl)];
  let seq = 0;
  parsed.forEach((chunks, i) => {
    const fctl = Buffer.alloc(26);
    fctl.writeUInt32BE(seq++, 0); fctl.writeUInt32BE(w, 4); fctl.writeUInt32BE(h, 8); fctl.writeUInt32BE(0, 12); fctl.writeUInt32BE(0, 16);
    fctl.writeUInt16BE(1, 20); fctl.writeUInt16BE(fps, 22); fctl.writeUInt8(0, 24); fctl.writeUInt8(0, 25);   // 지연 1/fps초, 지우기 없음, 덮어쓰기
    parts.push(chunk("fcTL", fctl));
    const idat = Buffer.concat(chunks.filter(c => c.type === "IDAT").map(c => c.data));
    if (i === 0) parts.push(chunk("IDAT", idat));
    else { const s = Buffer.alloc(4); s.writeUInt32BE(seq++); parts.push(chunk("fdAT", Buffer.concat([s, idat]))); }
  });
  parts.push(chunk("IEND", Buffer.alloc(0)));
  return Buffer.concat(parts);
};
