// Cuts the pieces the game needs out of the concept sheets: art/concepts → assets/images.
// Run again after replacing a sheet:  node tools/crop-concepts.js   then  npm run build
// Boxes and outlines are in pixels of a 2576 x 1449 sheet, scaled to the real image size,
// so a replacement sheet only needs the same layout.
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const root = path.join(__dirname, '..');
const SRC = path.join(root, 'art', 'concepts'), OUT = path.join(root, 'assets', 'images');
const REF_W = 2576, REF_H = 1449;

// name: [sheet, [x0, y0, x1, y1], options]
const CROPS = {
  // heal: the sheet has a nosebleed painted on; the game draws its own, so "Reduce gore" can leave it out
  // Julian's last call: portrait crops above the sheet's own button bar, left of its self-view box.
  // call_4 sits further left, so that the figure in the doorway is in the picture.
  julian_call_1: ['julian_call_1', [762, 2, 1772, 1340], { width: 540 }],
  julian_call_2: ['julian_call_2', [830, 2, 1840, 1340], { width: 540 }],
  julian_call_3: ['julian_call_3', [795, 2, 1805, 1340], { width: 540 }],
  julian_call_4: ['julian_call_4', [612, 2, 1622, 1340], { width: 540 }],
  // Shadow Figure: black PNGs whose alpha is the darkness of the drawing. `dark` = [solid at, clear at] luminance.
  shadow_stand: ['shadow_stand', [520, 100, 1110, 2130], { ref: [1659, 2212], width: 300, dark: [40, 245] }],
  shadow_walk: ['shadow_walk', [160, 190, 1570, 2075], { ref: [1659, 2212], width: 560, dark: [40, 245] }],
  shadow_wall: ['shadow_wall', [85, 120, 1625, 2212], { ref: [1659, 2212], width: 512, dark: [75, 165] }],
  julian_corrupted_face: ['julian', [1960, 78, 2496, 718]],
  julian_badge: ['julian', [2386, 1228, 2450, 1306]],
  mom_portrait: ['mom_and_mask', [490, 100, 790, 460]],
  mom_body: ['mom_and_mask', [230, 90, 1035, 1449], { sharpness: 1.4, key: [150, 1110], keep: [[372, 880, 500, 1100], [380, 1340, 820, 1449]], outline: [
    [612, 100], [690, 125], [745, 200], [765, 290], [775, 440], [730, 440], [740, 468], [850, 500], [915, 560], [960, 660], [985, 780],
    [1025, 900], [1028, 960], [975, 1020], [905, 1030], [905, 1100], [925, 1240], [920, 1325], [825, 1345], [835, 1449], [360, 1449],
    [360, 1340], [340, 1330], [355, 1140], [375, 1020], [300, 1025], [240, 940], [235, 890], [265, 780], [315, 640], [370, 540],
    [450, 495], [545, 468], [550, 445], [495, 450], [505, 360], [500, 260], [530, 180], [565, 125]] }],
  // her two free hands, for the flashback: one on the left and one on the right of the little inset
  mom_hand_l: ['mom_and_mask', [950, 1058, 1185, 1300], { outline: [
    [1012, 1064], [1032, 1066], [1040, 1110], [1075, 1100], [1122, 1062], [1136, 1070], [1125, 1100], [1165, 1082], [1175, 1095],
    [1140, 1135], [1172, 1155], [1165, 1170], [1115, 1190], [1085, 1205], [1055, 1230], [1010, 1295], [955, 1240], [975, 1180], [1000, 1130]] }],
  mom_hand_r: ['mom_and_mask', [1048, 1176, 1262, 1370], { outline: [
    [1070, 1218], [1085, 1215], [1125, 1232], [1160, 1240], [1163, 1190], [1178, 1180], [1192, 1215], [1215, 1255], [1258, 1305],
    [1235, 1366], [1180, 1345], [1125, 1320], [1072, 1305], [1075, 1288], [1115, 1290], [1060, 1262], [1052, 1245], [1070, 1242], [1110, 1255]] }],
  // The hospital memory. Mom and her bed are two tiles side by side, so that her face keeps its detail under the 1024 px limit.
  ...Object.fromEntries([['mom_hospital_l', 95, 1520], ['mom_hospital_r', 1520, 2576]].map(([name, x0, x1]) => [name,
    ['mom_hospital', [x0, 215, x1, 1449], { key: [40, 40], outline: [
      [445, 280], [600, 270], [705, 285], [735, 245], [800, 220], [875, 218], [935, 255], [950, 268], [1092, 243], [1100, 345], [1125, 350], [1285, 545], [1475, 830], [1550, 845], [1640, 850],
      [1710, 895], [1870, 950], [2100, 985], [2340, 1005], [2425, 1050], [2620, 980], [2620, 1500], [330, 1500], [350, 1340], [300, 1300],
      [300, 1195], [200, 1198], [98, 1185], [98, 1140], [118, 1128], [113, 690], [183, 692], [178, 732], [206, 732], [243, 662], [242, 630], [190, 652], [183, 680], [112, 678], [112, 650], [150, 600], [240, 580], [238, 555], [285, 552], [262, 500],
      [285, 415], [340, 388], [455, 385]] }]])),
  julian_hospital: ['julian_hospital', [455, 105, 1200, 2160], { ref: [1659, 2212], key: [60, 1600], outline: [
    [680, 110], [990, 110], [1000, 300], [970, 420], [1070, 470], [1145, 550], [1195, 900], [1195, 1210], [1135, 1260], [1125, 1350],
    [1060, 1370], [1070, 1500], [1070, 2000], [1075, 2150], [540, 2150], [545, 2030], [625, 1960], [630, 1500], [625, 1180], [630, 880],
    [480, 870], [462, 600], [505, 550], [512, 330], [680, 290]] }],
  mom_signing_hands:['mom_and_mask', [950, 1055, 1262, 1368]],
  porcelain_mask: ['mom_and_mask', [1540, 90, 2322, 1052]],
  wailer_full: ['wailer', [110, 75, 750, 1385]],
  listener_head: ['listeners', [2226, 214, 2526, 660]],
  listener_full: ['listeners', [0, 725, 836, 1395]],
  conductor_full: ['conductor', [135, 60, 840, 1330]],
  maya_face: ['maya', [1800, 45, 2340, 636]],
  maya_wrist_bct: ['maya', [1682, 696, 2520, 1052]],
};

// The sheet's studio background inside the outline: flood in from outside, through pixels whose colour is close to
// the background of that row (read in the two clear columns given by `key`).
async function keyOut(mask, png, file, columns, top, h, { width, height }, keep) {
  const px = await sharp(png).raw().toBuffer();
  const sides = await Promise.all(columns.map(left => sharp(file).removeAlpha().extract({ left, top, width: 1, height: h }).resize(1, height, { fit: 'fill' }).raw().toBuffer()));
  const isBackground = i => {
    const x = i % width, y = (i / width) | 0, u = x / width;
    if (keep.some(([a, b, c, d]) => x > a && x < c && y > b && y < d)) return false;   // dark shadows that look like background
    return Math.hypot(...[0, 1, 2].map(c => px[i * 3 + c] - (sides[0][y * 3 + c] * (1 - u) + sides[1][y * 3 + c] * u))) < 26;
  };
  const queue = [], seen = new Uint8Array(width * height);
  for (let i = 0; i < seen.length; i++) if (mask[i] < 128) { seen[i] = 1; queue.push(i); }
  while (queue.length) {
    const i = queue.pop(), x = i % width;
    for (const n of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
      if (n < 0 || n >= seen.length || seen[n] || !isBackground(n)) continue;
      seen[n] = 1; mask[n] = 0; queue.push(n);
    }
  }
  const soft = await sharp(mask, { raw: { width, height, channels: 1 } }).blur(1.2).extractChannel(0).raw().toBuffer();
  soft.copy(mask);
}

async function crop(name, [sheet, [x0, y0, x1, y1], opt = {}]) {
  const file = ['.jpg', '.jpeg', '.png'].map(e => path.join(SRC, sheet + e)).find(f => fs.existsSync(f));
  if (!file) throw new Error(`${name}: no ${sheet}.jpg / .jpeg / .png in art/concepts`);
  const { width, height } = await sharp(file).metadata();
  const [refW, refH] = opt.ref || [REF_W, REF_H], sx = width / refW, sy = height / refH;
  const left = Math.round(x0 * sx), top = Math.round(y0 * sy);
  const w = Math.min(width - left, Math.round((x1 - x0) * sx)), h = Math.min(height - top, Math.round((y1 - y0) * sy));
  let img = sharp(file).extract({ left, top, width: w, height: h }).resize({ width: opt.width || 1024, height: 1024, fit: 'inside', withoutEnlargement: true });
  if (opt.dark) {   // darkness becomes opacity; not a palette PNG, which would band the smoke
    const { data, info } = await img.flatten({ background: '#fff' }).greyscale().raw().toBuffer({ resolveWithObject: true });
    const [solid, clear] = opt.dark, out = Buffer.alloc(info.width * info.height * 2);
    for (let i = 0; i < info.width * info.height; i++) {
      const t = Math.min(1, Math.max(0, (clear - data[i * info.channels]) / (clear - solid)));
      out[i * 2 + 1] = Math.round(t * t * (3 - 2 * t) * 63.75) * 4 > 255 ? 255 : Math.round(t * t * (3 - 2 * t) * 63.75) * 4;
    }
    return sharp(out, { raw: { width: info.width, height: info.height, channels: 2 } }).png({ compressionLevel: 9 }).toFile(path.join(OUT, name + '.png'));
  }
  if (opt.heal) {   // cover a spot with the mirrored skin from the other side, soft at the edges
    const [a, b, c, d] = opt.heal.box;
    const base = await img.png().toBuffer(), k = (await sharp(base).metadata()).width / (x1 - x0);
    const at = x => Math.round((x - x0) * k), pw = Math.round((c - a) * k), ph = Math.round((d - b) * k);
    const oval = Buffer.from(`<svg width="${pw}" height="${ph}"><ellipse cx="${pw / 2}" cy="${ph / 2}" rx="${pw * 0.42}" ry="${ph * 0.44}" fill="#fff"/></svg>`);
    const alpha = await sharp(oval).blur(2.5).extractChannel(3).raw().toBuffer();
    const skin = await sharp(base).extract({ left: at(opt.heal.from), top: Math.round((b - y0) * k), width: pw, height: ph }).flop().removeAlpha().raw().toBuffer();
    const patch = await sharp(skin, { raw: { width: pw, height: ph, channels: 3 } }).joinChannel(alpha, { raw: { width: pw, height: ph, channels: 1 } }).png().toBuffer();
    img = sharp(await sharp(base).composite([{ input: patch, left: at(a), top: Math.round((b - y0) * k) }]).png().toBuffer());
  }
  if (!opt.outline) return img.jpeg({ quality: 80, mozjpeg: true }).toFile(path.join(OUT, name + '.jpg'));

  // cut-out with a soft edge (PNG, because it needs transparency)
  const { data, info } = await img.removeAlpha().png().toBuffer({ resolveWithObject: true });
  const k = info.width / (x1 - x0);
  const points = opt.outline.map(([x, y]) => `${(x - x0) * k},${(y - y0) * k}`).join(' ');
  const mask = await sharp(Buffer.from(`<svg width="${info.width}" height="${info.height}"><polygon points="${points}" fill="#fff"/></svg>`))
    .blur(opt.feather || 2.5).extractChannel(0).raw().toBuffer();
  if (opt.key) await keyOut(mask, data, file, opt.key.map(x => Math.round(x * sx)), top, h, info,
    (opt.keep || []).map(([a, b, c, d]) => [(a - x0) * k, (b - y0) * k, (c - x0) * k, (d - y0) * k]));
  const rgb = await sharp(data).blur(opt.sharpness || 0.6).raw().toBuffer();
  const cut = await sharp(rgb, { raw: { width: info.width, height: info.height, channels: 3 } })
    .joinChannel(mask, { raw: { width: info.width, height: info.height, channels: 1 } }).png().toBuffer();
  return sharp(cut).png({ palette: true, quality: 85 }).toFile(path.join(OUT, name + '.png'));
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  for (const [name, spec] of Object.entries(CROPS)) {
    const out = await crop(name, spec);
    if (out.width > 1024 || out.height > 1024) throw new Error(name + ' is larger than 1024 px');
    console.log(name.padEnd(24), `${out.width}x${out.height}`, Math.round(out.size / 1024) + ' KB');
  }
})().catch(e => { console.error(e.message); process.exit(1); });
