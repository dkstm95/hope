import { createHash } from "node:crypto";
import { brotliCompressSync, brotliDecompressSync, constants } from "node:zlib";

// Only parse the three verified TrueType WOFF2 files packaged with Hope.
// New faces need verification before we can rely on their table formats and IDs.
const knownFaces = new Set([
  "04a13754c4b99ba06a5d98648075751ef273f532881b2c67af46b22230913307",
  "a83f8f0286045306fedc149c0a8112d113a2f8cfc557dcb1ebee4a902d99df8a",
  "5362eae258ca7c2ed5388cdc36462838bf6ea4cc0e1b84385e431edd607f35ed",
]);
const cache = new WeakMap();

// Both Sans faces share these output glyphs across all GSUB single and
// ligature substitutions. Code has no GSUB. Keep the original glyph numbers
// throughout, including gaps, so kerning and contextual lookups stay valid.
const substitutionRanges = [
  [112, 113], [258, 258], [264, 356], [668, 668], [671, 671], [675, 675],
  [748, 756], [764, 764], [842, 845], [847, 850], [12258, 12261],
];

function base128(n) {
  const bytes = [n & 127];
  while ((n >>>= 7)) bytes.unshift(128 | (n & 127));
  return Buffer.from(bytes);
}

function readTables(bytes) {
  let offset = 48;
  function length() {
    let value = 0;
    do {
      value = value * 128 + (bytes[offset] & 127);
    } while (bytes[offset++] >= 128);
    return value;
  }
  const entries = [];
  for (let i = 0; i < bytes.readUInt16BE(12); i++) {
    const start = offset;
    const tag = bytes[offset++] & 63;
    if (tag === 63) offset += 4;
    const id = bytes.subarray(start, offset);
    const original = length();
    const transformed = tag === 10 || tag === 11; // glyf, loca
    entries.push({ tag, id, original, transformed, size: transformed ? length() : original });
  }
  const data = brotliDecompressSync(bytes.subarray(offset, offset + bytes.readUInt32BE(20)));
  offset = 0;
  for (const entry of entries) entry.data = data.subarray(offset, offset += entry.size);
  return entries;
}

function writeTables(header, entries) {
  const directory = [];
  let sfntSize = 12 + 16 * entries.length;
  for (const entry of entries) {
    const length = entry.transformed ? entry.original : entry.data.length;
    sfntSize += (length + 3) & ~3;
    directory.push(entry.id, base128(length));
    if (entry.transformed) directory.push(base128(entry.data.length));
  }
  const compressed = brotliCompressSync(Buffer.concat(entries.map(({ data }) => data)), {
    params: { [constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_FONT, [constants.BROTLI_PARAM_QUALITY]: 5 },
  });
  // Pad the container to a four-byte boundary, outside the Brotli stream.
  const length = header.length + directory.reduce((n, part) => n + part.length, 0) + compressed.length;
  const output = Buffer.concat([header, ...directory, compressed], (length + 3) & ~3);
  output.writeUInt32BE(output.length, 8);
  output.writeUInt32BE(sfntSize, 16);
  output.writeUInt32BE(compressed.length, 20);
  return output;
}

// The packaged Unicode mappings use a shared OpenType format 4 table.
function unicodeMap(cmap) {
  const data = cmap.subarray(cmap.readUInt32BE(8));
  const n = data.readUInt16BE(6) / 2;
  const mapping = new Uint16Array(65536);
  for (let i = 0; i < n; i++) {
    const end = data.readUInt16BE(14 + i * 2);
    const start = data.readUInt16BE(16 + (n + i) * 2);
    const delta = data.readUInt16BE(16 + (2 * n + i) * 2);
    const index = 16 + (3 * n + i) * 2;
    const offset = data.readUInt16BE(index);
    for (let cp = start; cp <= end; cp++) {
      const glyph = offset ? data.readUInt16BE(index + offset + 2 * (cp - start)) : cp;
      if (!offset || glyph) mapping[cp] = glyph + delta;
    }
  }
  return mapping;
}

function subsetCmap(points, mapping, keep) {
  const segments = [];
  for (const cp of points) {
    const glyph = mapping[cp];
    if (!glyph) continue;
    keep.add(glyph);
    const delta = (glyph - cp) & 65535;
    const previous = segments.at(-1);
    if (previous && previous.end + 1 === cp && previous.delta === delta) previous.end = cp;
    else segments.push({ start: cp, end: cp, delta });
  }
  segments.push({ start: 65535, end: 65535, delta: 1 });
  const n = segments.length;
  const size = 16 + n * 8;
  if (size > 65535) return null;
  const cmap = Buffer.alloc(20 + size);
  Buffer.from("00000002000000030000001400030001000000140004", "hex").copy(cmap);
  const power = Math.floor(Math.log2(n));
  cmap.writeUInt16BE(size, 22);
  cmap.writeUInt16BE(n * 2, 26);
  cmap.writeUInt16BE(2 << power, 28);
  cmap.writeUInt16BE(power, 30);
  cmap.writeUInt16BE(n * 2 - (2 << power), 32);
  segments.forEach(({ start, end, delta }, i) => {
    cmap.writeUInt16BE(end, 34 + 2 * i);
    cmap.writeUInt16BE(start, 36 + 2 * (n + i));
    cmap.writeUInt16BE(delta, 36 + 2 * (2 * n + i));
  });
  return cmap;
}

function read255(stream, position, index) {
  const byte = stream[position[index]++];
  if (byte === 253) {
    position[index] += 2;
    return stream.readUInt16BE(position[index] - 2);
  }
  if (byte >= 254) return stream[position[index]++] + (byte === 254 ? 506 : 253);
  return byte;
}

// Advance past a WOFF2 point triplet and count bytes in the corresponding
// TrueType flag run and coordinate deltas for the reconstructed glyf length.
function pointSize(flags, coords, positions, count) {
  let size = 0;
  let previous;
  let run = 0;
  for (let i = 0; i < count; i++) {
    const code = flags[positions[2]++];
    const f = code & 127;
    const offset = positions[3];
    const first = coords[offset];
    let x;
    let y;
    if (f < 10) {
      x = 0;
      y = ((f & 14) << 7) + first;
    } else if (f < 20) {
      x = (((f - 10) & 14) << 7) + first;
      y = 0;
    } else if (f < 84) {
      x = 1 + ((f - 20) & 48) + (first >> 4);
      y = 1 + (((f - 20) & 12) << 2) + (first & 15);
    } else if (f < 120) {
      x = 1 + Math.floor((f - 84) / 12) * 256 + first;
      y = 1 + Math.floor(((f - 84) % 12) / 4) * 256 + coords[offset + 1];
    } else if (f < 124) {
      x = coords.readUInt16BE(offset) >> 4;
      y = coords.readUInt16BE(offset + 1) & 4095;
    } else {
      x = coords.readUInt16BE(offset);
      y = coords.readUInt16BE(offset + 2);
    }
    const flag = (code < 128 ? 1 : 0)
      | (x === 0 ? 16 : x < 256 ? 2 | ((f & 1) << 4) : 0)
      | (y === 0 ? 32 : y < 256 ? 4 | ((f & (f < 10 ? 1 : 2)) ? 32 : 0) : 0);
    if (previous !== flag || run === 256) run = 0;
    if (++run <= 2) size++;
    previous = flag;
    size += (x ? x < 256 ? 1 : 2 : 0) + (y ? y < 256 ? 1 : 2 : 0);
    positions[3] += f < 84 ? 1 : f < 120 ? 2 : f < 124 ? 3 : 4;
  }
  return size;
}

function indexGlyphs(glyf) {
  const count = glyf.readUInt16BE(4);
  const bitmapBytes = Math.ceil(count / 32) * 4;
  let cursor = 36;
  const streams = Array.from({ length: 7 }, (_, i) =>
    glyf.subarray(cursor, cursor += glyf.readUInt32BE(8 + 4 * i)));
  const [contours, points, flags, coordinates, composites, boxes] = streams;
  const offsets = streams.map(() => new Uint32Array(count + 1));
  const sizes = new Uint32Array(count);
  const parts = new Map();
  const position = [0, 0, 0, 0, 0, bitmapBytes, 0];
  for (let gid = 0; gid < count; gid++) {
    for (let i = 0; i < streams.length; i++) offsets[i][gid] = position[i];
    const n = contours.readInt16BE(gid * 2);
    position[0] += 2;
    if (n === 0) continue;
    let length = 10;
    let instructions = n > 0;
    if (n > 0) {
      let total = 0;
      for (let i = 0; i < n; i++) total += read255(points, position, 1);
      length += n * 2 + pointSize(flags, coordinates, position, total);
    } else {
      const children = [];
      let component;
      do {
        component = composites.readUInt16BE(position[4]);
        children.push(composites.readUInt16BE(position[4] + 2));
        position[4] += (component & 1 ? 8 : 6)
          + (component & 8 ? 2 : component & 64 ? 4 : component & 128 ? 8 : 0);
        if (component & 256) instructions = true;
      } while (component & 32);
      parts.set(gid, children);
      length += position[4] - offsets[4][gid];
    }
    if (instructions) {
      const size = read255(coordinates, position, 3);
      length += 2 + size;
      position[6] += size;
    }
    if (boxes[gid >> 3] & (128 >> (gid & 7))) position[5] += 8;
    sizes[gid] = (length + 3) & ~3;
  }
  for (let i = 0; i < streams.length; i++) {
    if (streams[i].length !== position[i]) throw new Error("Unexpected Hope WOFF2 stream size");
    offsets[i][count] = position[i];
  }
  return { streams, offsets, sizes, parts, bitmapBytes };
}

function subsetGlyphs(table, index, glyphs) {
  const { streams, offsets, sizes, bitmapBytes } = index;
  const header = Buffer.from(table.data.subarray(0, 36));
  const contours = Buffer.alloc(streams[0].length);
  const bitmap = Buffer.alloc(bitmapBytes);
  let original = 0;
  for (const gid of glyphs) {
    original += sizes[gid];
    contours.writeInt16BE(streams[0].readInt16BE(gid * 2), gid * 2);
    if (offsets[5][gid + 1] !== offsets[5][gid]) bitmap[gid >> 3] |= 128 >> (gid & 7);
  }
  const result = [header, contours];
  for (let i = 1; i < streams.length; i++) {
    const chunks = i === 5 ? [bitmap] : [];
    for (const gid of glyphs) {
      const start = offsets[i][gid];
      const end = offsets[i][gid + 1];
      if (start !== end) chunks.push(streams[i].subarray(start, end));
    }
    const stream = Buffer.concat(chunks);
    header.writeUInt32BE(stream.length, 8 + 4 * i);
    result.push(stream);
  }
  table.original = original;
  table.data = Buffer.concat(result);
}

function parse(bytes) {
  if (!knownFaces.has(createHash("sha256").update(bytes).digest("hex"))) return null;
  const entries = readTables(bytes);
  const table = (tag) => entries.find((entry) => entry.tag === tag).data;
  return {
    entries,
    mapping: unicodeMap(table(0)),
    metrics: table(2).readUInt16BE(34),
    index: indexGlyphs(table(10)),
    hasSubstitutions: entries.some(({ tag }) => tag === 28),
  };
}

function subset(bytes, points) {
  if (!cache.has(bytes)) cache.set(bytes, parse(bytes));
  const font = cache.get(bytes);
  if (!font) return bytes;
  const keep = new Set([0]);
  const cmap = subsetCmap(points, font.mapping, keep);
  if (!cmap) return bytes;
  if (font.hasSubstitutions) {
    for (const [start, end] of substitutionRanges) for (let i = start; i <= end; i++) keep.add(i);
  }
  for (const gid of keep) for (const child of font.index.parts.get(gid) ?? []) keep.add(child);
  const glyphs = [...keep].sort((a, b) => a - b);
  const entries = font.entries.map((entry) => ({ ...entry }));
  const table = (tag) => entries.find((entry) => entry.tag === tag);
  table(0).data = cmap;
  const source = table(3).data;
  const metrics = Buffer.alloc(source.length);
  for (const gid of glyphs) {
    const offset = gid < font.metrics ? 4 * gid : 2 * (gid + font.metrics);
    source.copy(metrics, offset, offset, offset + (gid < font.metrics ? 4 : 2));
  }
  source.copy(metrics, 4 * font.metrics - 4, 4 * font.metrics - 4, 4 * font.metrics - 2);
  table(3).data = metrics;
  subsetGlyphs(table(10), font.index, glyphs);
  const result = writeTables(bytes.subarray(0, 48), entries);
  return result.length < bytes.length ? result : bytes;
}

/** Include hidden, generated and interactive text alongside visible content. */
export function documentFonts(fonts, body, styles, editableText) {
  const points = new Set();
  for (let cp = 32; cp < 127; cp++) points.add(cp);
  // The body includes scripts and JSON. Skip long printable ASCII runs such
  // as inline images, keeping the last letter for any combining mark after it.
  for (const source of [body, styles, "\u00a0•…◦▪"]) {
    const text = source.replace(/[ -~]{64,}([ -~])/gu, "$1");
    for (const form of [text, text.normalize("NFC"), text.normalize("NFD")]) {
      for (const char of form) points.add(char.codePointAt(0));
    }
  }
  const sorted = [...points].sort((a, b) => a - b);
  return {
    sansMedium: editableText ? fonts.sansMedium : subset(fonts.sansMedium, sorted),
    sansBold: subset(fonts.sansBold, sorted),
    code: subset(fonts.code, sorted),
  };
}
