'use strict';
// Coordinates are in the untouched 2160 x 3840 master, x to the right, y down.
const fs = require('fs'),
  path = require('path'),
  crypto = require('crypto'),
  assert = require('assert/strict');
const sharp = require('sharp'),
  { createCanvas, Path2D } = require('@napi-rs/canvas');
// Read from a private, user-supplied input directory. Only write under dist/.
if (!process.argv[2]) throw Error('Usage: node tools/split.cjs <R1-input-directory>');
const input = path.resolve(process.argv[2]);
const dest = path.resolve(__dirname, '../dist/rebuilt');
for (const d of ['native', 'rig', 'proof']) fs.mkdirSync(path.join(dest, d), { recursive: true });
process.chdir(dest);
const source = (name) => path.join(input, name);

const W = 2160,
  H = 3840,
  N = W * H,
  sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const paths = [
  [
    'tail',
    '鲸尾',
    'M 1562 1805 Q 1858 1817 1650 1569 Q 1632 1460 1676 1375 L 1774 1340 H2160 V2322 H1630 L1618 2248 L1501 2002 Q1468 1935 1462 1898 L1502 1814Z',
    36,
  ],
  ['rearL', '左后发', 'M0 0H1020V2050H0Z', 38],
  ['rearR', '右后发', 'M1020 0H2160V2050H1020Z', 38],
  [
    'neck',
    '颈部',
    'M 1002 726 L1139 687 Q1147 722 1145 789 Q1144 797 1112 807 L1054 851 L1015 842 Q1018 805 1012 778Z',
    46,
  ],
  [
    'body',
    '上身与裙装',
    'M1006 791 Q986 800 976 833 L919 851 L883 849 Q834 791 824 816 Q801 800 783 830 Q766 855 775 877 Q721 869 742 944 Q703 979 687 1040 L678 1063 Q637 1081 655 1102 Q636 1133 657 1156 L672 1191 Q625 1250 667 1275 L651 1336 Q642 1383 686 1442 Q706 1465 748 1425 Q786 1391 779 1349 L791 1383 L776 1396 L774 1464 L718 1542 L662 1592 L600 1652 L528 1788 L324 2033 L100 2320 V3840 H1900 V2288 L1623 2254 L1573 2083 L1619 2051 L1579 1933 Q1633 1872 1522 1781 L1406 1660 L1351 1618 Q1461 1663 1441 1583 L1438 1505 Q1465 1365 1422 1376 Q1353 1356 1250 1410 L1291 1317 L1320 1316 L1340 1244 Q1469 1176 1398 1038 Q1450 990 1401 962 Q1448 881 1367 865 Q1365 790 1307 812 Q1239 840 1212 851 L1168 842 L1151 776 L1145 787 Q1120 818 1043 837 L1033 855 L1015 817Z',
    38,
  ],
  ['finL', '左鳍与发结', 'M503 620 L641 446 L652 386 L745 394 L724 619 L683 668 L507 687Z', 10],
  [
    'finR',
    '右鳍与发结',
    'M1199 370 L1287 312 L1371 331 L1545 494 L1555 602 L1352 576 L1311 558 L1263 486Z',
    10,
  ],
  [
    'face',
    '脸与五官',
    'M840 491 L1000 290 L1161 382 L1212 545 L1198 651 C1181 705 1127 748 1068 783 Q1060 788 1044 783 C936 759 920 742 895 700 Q875 699 863 674 L835 616Z',
    24,
  ],
  [
    'fringe',
    '发冠与前发',
    'M696 540 Q730 199 935 157 Q1192 136 1272 413 L1307 562 Q1308 683 1238 746 L1170 819 Q1204 715 1196 651 Q1184 666 1147 677 Q1186 654 1199 587 L1198 529 Q1108 470 1051 384 Q1040 512 1067 562 L1030 528 L1052 575 L1016 553 L1031 577 Q966 539 963 509 Q971 567 996 580 L953 542 L950 564 Q939 543 929 513 L948 563 Q898 532 894 411 Q869 481 870 576 L857 512 L844 607 L850 623 L869 650 Q885 683 919 685 Q897 691 864 671 Q878 703 898 706 L929 823 Q874 802 846 794 C761 737 730 722 696 540Z',
    8,
  ],
  [
    'lockL',
    '左鬓发',
    'M733 537 C729 657 789 771 855 813 Q870 896 778 953 L798 949 L784 962 L808 951 L836 950 Q907 903 902 810 L889 740 Q770 669 786 531Z',
    10,
  ],
  [
    'lockR',
    '右鬓发',
    'M1244 493 Q1250 626 1189 758 Q1151 865 1123 902 Q1113 940 1137 993 L1163 1043 L1167 1005 L1195 1020 Q1140 965 1188 884 Q1284 708 1312 575Z',
    9,
  ],
  [
    'cap',
    '女仆发箍',
    'M666 391 L740 414 Q810 206 963 208 Q1126 173 1224 371 L1314 334 L1284 152 L1150 122 L1103 95 L839 99 L750 171 L670 266Z',
    5,
  ],
  [
    'sprout',
    '喷水呆毛',
    'M800 121 Q872 51 932 84 L969 122 L978 194 L990 193 L1000 119 Q1055 72 1113 122 L1117 0 H793Z',
    6,
  ],
  [
    'bowl',
    '米饭、碗与双手',
    'M670 1059 Q683 1049 686 1045 Q692 1018 747 969 L746 950 Q850 932 899 963 Q955 995 970 1048 L981 1053 Q979 1104 960 1140 Q1002 1140 1011 1216 L1097 1293 L1116 1444 L947 1276 L877 1272 L832 1256 L793 1224 L777 1346 L694 1358 L710 1252 L712 1233 L668 1196 L655 1158 L648 1124 L656 1104 L645 1082Z',
    5,
  ],
  [
    'grain',
    '嘴角米粒',
    'M1082 688 Q1084 676 1094 675 Q1104 674 1104 692 Q1116 702 1105 710 Q1095 714 1092 701 Q1084 699 1082 688Z',
    2,
  ],
];
const fmt = (data, w, h) => sharp(data, { raw: { width: w, height: h, channels: 4 } });
const load = async (file) => {
  const { data, info } = await sharp(source(file))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  assert.equal(info.width, W);
  assert.equal(info.height, H);
  return data;
};
function raster(d) {
  const c = createCanvas(W, 2600),
    g = c.getContext('2d');
  g.fillStyle = 'white';
  g.fill(new Path2D(d));
  return g.getImageData(0, 0, W, 2600).data;
}
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
async function run() {
  const orig = await load('master.png'),
    owner = new Uint8Array(N).fill(4),
    rebuild = Buffer.alloc(orig.length);
  const sheets = await Promise.all(
    ['01-rear', '02-front', '03-face', '04-costume'].map((f) => load('api/' + f + '.png')),
  );
  const [rear, front, skin, cost] = sheets;
  // Front-to-back relations at crossing boundaries are authored here, before any fill.
  for (const k of [1, 2, 0, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]) {
    const mask = raster(paths[k][2]);
    for (let j = 0; j < W * 2600; j++) {
      const i = 4 * j;
      if (mask[i + 3] < 128) continue;
      const x = j % W,
        y = (j / W) | 0;
      if (k === 4 && owner[j] === 0 && y > 1802) {
        // Apron bow ribbons in front of the tail.
        if (
          (y < 1940 && x > 1594) ||
          (y >= 1940 && x > 1500 + 0.49 * (y - 1940) && x > 1549 + Math.max(0, y - 1947) * 0.53)
        )
          continue;
      }
      if (k === 4 && y < 1790 && y > 790) {
        const blue = orig[i + 2] - orig[i],
          lum = orig[i];
        const dress = cost[i + 3] > 140;
        if ((x < 756 && y > 1270 && y < 1445) || (x < 810 && y > 1290 && y < 1465)) {
          if (blue > 50 && x < 775) continue;
        }
        if (
          ((y > 1350 && x > 1296) || (x < 705 && y > 1448) || (y < 1040 && x < 835) || y < 870) &&
          !dress &&
          blue > 49 &&
          lum < 118
        )
          continue;
      }
      if (k === 8 && owner[j] === 7 && orig[i] > orig[i + 2] + 6 && y > 400) continue;
      if (
        (k === 9 || k === 10) &&
        y > 806 &&
        (orig[i] > 129 || orig[i + 2] - orig[i] < 22) &&
        orig[i] + 12 >= orig[i + 1]
      )
        continue;
      if (k === 13 && (y < 1055 || x < 742) && orig[i + 2] - orig[i] > 52 && orig[i] < 145)
        continue;
      owner[j] = k;
    }
  }
  // Protect the hands and the two dark, differently coloured sleeves at the hem of the bowl.
  for (let y = 0; y < 2050; y++)
    for (let x = 0; x < W; x++) {
      const j = y * W + x,
        i = j * 4,
        red = orig[i],
        green = orig[i + 1],
        blue = orig[i + 2];
      if (y < 100 || (y < 122 && x > 814 && x < 1104 && blue - red > 46)) owner[j] = 12;
      if (y > 783 && y < 845 && x > 1006 && x < 1146 && red > blue + 18) owner[j] = 3;
      if (y > 668 && y < 784 && x >= 899 && x < 1195 && red > blue + 16 && owner[j] === 8)
        owner[j] = 7;
      if (
        y > 1385 &&
        y < 1790 &&
        x > 1645 &&
        x < 1720 &&
        owner[j] === 0 &&
        blue - green < 75 &&
        green - red > 37
      )
        owner[j] = 2;
      if (y > 1470 && y < 1800 && x > 1540 && x < 1644 && owner[j] === 0) owner[j] = 2;
      if (
        y > 800 &&
        y < 955 &&
        x > 809 &&
        x < 897 &&
        red < 115 &&
        blue - red > 42 &&
        blue - green > 24 &&
        x < (y < 875 ? 898 : 876)
      )
        owner[j] = 9;
      if (
        y > 850 &&
        y < 1010 &&
        x > 1150 &&
        x < 1175 &&
        red < 100 &&
        blue - red > 25 &&
        blue - green > 16
      )
        owner[j] = 10;
    }
  // Trace the single inked jaw edge: the neck must never carry the lower jaw outline.
  const jp = [
    [942, 748],
    [969, 760],
    [990, 768],
    [1010, 774],
    [1030, 780],
    [1055, 785],
    [1060, 785],
    [1067, 783],
    [1095, 767],
    [1120, 751],
    [1150, 727],
    [1170, 706],
    [1183, 688],
    [1190, 675],
  ];
  const jawAt = [];
  for (let x = 943; x <= 1190; x++) {
    let m = jp.findIndex((a) => a[0] >= x),
      [x0, a] = jp[m - 1],
      [x1, b] = jp[m];
    let y = Math.round(a + ((b - a) * (x - x0)) / (x1 - x0)),
      min = 1e6,
      edge = y;
    for (let v = y - 4; v <= y + 4; v++) {
      let col = (W * v + x) * 4,
        val = orig[col + 1] + Math.abs(v - y) * 2;
      if (val < min && orig[col] > orig[col + 2] + 10) {
        min = val;
        edge = v;
      }
    }
    jawAt[x] = edge + 1;
    for (let v = y - 8; v <= y + 8; v++) {
      let j = v * W + x;
      if (v <= edge + 1) owner[j] = 7;
      else if (x >= 1011 && x <= 1144) owner[j] = 3;
      else if (owner[j] === 7 || owner[j] === 3) owner[j] = x < 1020 ? 1 : 2;
    }
  }
  // Split only the original bangs that overlap the eyelid, not the eyes underneath it.
  for (let y = 418; y < 598; y++)
    for (let x = 837; x < 1215; x++) {
      const j = y * W + x,
        i = 4 * j;
      if (owner[j] !== 7) continue;
      const above =
        x < 1010
          ? y < 554 + 0.008 * (x - 913) ** 2 - 0.14 * (x - 913)
          : y < 504 + 0.006 * (x - 1134) ** 2;
      if (above && orig[i] - orig[i + 2] < 10) owner[j] = 8;
      if (y < 567 && x > 940 && x < 984 && orig[i] - orig[i + 2] < 25 && orig[i + 1] > 100)
        owner[j] = 8;
      if (x > 970 && x < 1061 && y > 545 && orig[i] > 200 && orig[i + 2] < orig[i] - 17)
        owner[j] = 7;
      if (x > 1060 && x < 1072 && y < 564 && orig[i] - orig[i + 2] < 19) owner[j] = 8;
    }
  // Anchor the trailing hem, the waist bow and the white folded ribbon in front of the whale.
  for (let y = 1360; y <= 1910; y++)
    for (let x = 380; x < 1770; x++) {
      const j = y * W + x,
        i = j * 4;
      if (y < 1392 && x < 1742 && owner[j] === 0) owner[j] = 2;
      if (x < 780 && y > 1444 && owner[j] === 1 && orig[i] > 135 && orig[i + 2] - orig[i] < 47)
        owner[j] = 4;
      if (x > 1210 && x <= 1612 && owner[j] === 2 && orig[i] > 120 && orig[i + 2] - orig[i] < 45)
        owner[j] = 4;
      if (x > 1546 && x < 1612 && owner[j] === 0 && orig[i] > 126 && orig[i + 2] - orig[i] < 45)
        owner[j] = 4;
    }
  const parts = paths.map(([name, label, d, extend], id) => ({
    id,
    name,
    label,
    extend,
    x: W,
    y: H,
    right: 0,
    bottom: 0,
    count: 0,
    fill: 0,
    cloud: 0,
  }));
  // Preserve the low-alpha residuals in a separate source-only sheet for exact reassembly.
  const noise = Buffer.alloc(orig.length);
  for (let j = 0; j < N; j++) {
    if (!orig[4 * j + 3]) continue;
    if (orig[4 * j + 3] < 4) {
      noise.writeUInt32LE(orig.readUInt32LE(4 * j), 4 * j);
      continue;
    }
    const p = parts[owner[j]],
      x = j % W,
      y = (j / W) | 0;
    p.count++;
    p.x = Math.min(p.x, x);
    p.y = Math.min(p.y, y);
    p.right = Math.max(p.right, x + 1);
    p.bottom = Math.max(p.bottom, y + 1);
  }
  await fmt(noise, W, H).png().toFile('native/subpixel.png');
  // Read the residuals back from disk, exactly as for every other native part.
  const residual = await sharp('native/subpixel.png').raw().toBuffer();
  assert(residual.equals(noise));
  residual.copy(rebuild);
  for (const p of parts) {
    assert(p.count > 0, 'Empty region: ' + p.name);
    const k = p.id,
      dist = p.extend,
      pad = dist + 4;
    const x0 = Math.max(0, p.x - pad),
      y0 = Math.max(0, p.y - pad),
      w = Math.min(W, p.right + pad) - x0,
      h = Math.min(H, p.bottom + pad) - y0,
      n = w * h;
    p.rect = [x0, y0, w, h];
    delete p.right;
    delete p.bottom;
    delete p.x;
    delete p.y;
    const b = Buffer.alloc(n * 4),
      nearest = new Int32Array(n).fill(-1),
      depth = new Uint8Array(n),
      queue = new Int32Array(n);
    let end = 0;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const uv = y * w + x,
          j = (y + y0) * W + x0 + x;
        if (orig[j * 4 + 3] < 4 || owner[j] !== k) continue;
        b.writeUInt32LE(orig.readUInt32LE(j * 4), uv * 4);
        if (orig[j * 4 + 3] >= 190) {
          nearest[uv] = j;
          queue[end++] = uv;
        }
      }
    await fmt(b, w, h)
      .png()
      .toFile('native/' + p.name + '.png');
    const reread = await sharp('native/' + p.name + '.png')
      .raw()
      .toBuffer();
    assert(reread.equals(b));
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4,
          j = ((y + y0) * W + x0 + x) * 4;
        if (!b[i + 3]) continue;
        assert.equal(rebuild[j + 3], 0);
        rebuild.writeUInt32LE(reread.readUInt32LE(i), j);
      }
    // A hidden overlap only extends behind a higher layer. Never grow the outer silhouette.
    for (let head = 0; head < end; head++) {
      const a = queue[head],
        dd = depth[a] + 1;
      if (dd > dist) continue;
      const ay = (a / w) | 0,
        ax = a - ay * w;
      for (const m of [a - 1, a + 1, a - w, a + w]) {
        if (m < 0 || m >= n || nearest[m] >= 0 || Math.abs((m % w) - ax) > 1) continue;
        const x = (m % w) + x0,
          y = ((m / w) | 0) + y0,
          j = y * W + x,
          i = 4 * j;
        if (owner[j] <= k || orig[i + 3] < 225) continue;
        if (k === 3 && (x < 1011 || x > 1144)) continue;
        nearest[m] = nearest[a];
        depth[m] = dd;
        queue[end++] = m;
        const u = nearest[m],
          sx = u % W,
          sy = (u / W) | 0;
        let f = orig,
          t = i,
          wt = 0;
        if (k === 1 || k === 2) {
          f = rear;
          t = 4 * (y * W + x);
          wt = f[t + 3] > 222 ? clamp((dd - 1) / 10, 0, 1) : 0;
        } else if (k === 3) {
          f = cost;
          t = 4 * (clamp(y + 7, 770, 788) * W + clamp(x, 1020, 1140));
          wt = 0.38;
        } else if (k === 4 && y < 1025 && x > 737 && x < 1300) {
          f = cost;
          t = 4 * ((y + 1) * W + x + 1);
          wt = f[t + 3] > 205 ? clamp(dd / 5, 0, 1) : 0;
        } else if (k === 7) {
          f = skin;
          t = 4 * ((y + 12) * W + x);
          wt = f[t + 3] > 235 ? clamp(dd / 6, 0, 1) : 0;
          if (owner[j] === 14) {
            f = orig;
            t = 4 * ((y + 9) * W + 1073);
            wt = 1;
          }
        } else if (k === 8 && y < 865) {
          f = front;
          t = i;
          wt = f[i + 3] > 225 ? 0.85 : 0;
        }
        // For the welded sections neighbouring texels are copied from the same illustration.
        const welded =
          k === 0 || (k === 4 && owner[j] === 13) || k === 5 || k === 6 || (k >= 8 && wt === 0);
        const fallback = welded
          ? i
          : 4 *
            (clamp(sy + Math.sign(sy - y), 0, H - 1) * W + clamp(sx + Math.sign(sx - x), 0, W - 1));
        if (k === 3) {
          const xx = clamp(x, 1016, 1140),
            yy = jawAt[xx] + 3;
          const outline = x === 1011 || x === 1144 ? 0.6 : x === 1012 || x === 1143 ? 0.77 : 1;
          const fade = clamp((jawAt[xx] - y) / 24, 0, 1);
          for (let c = 0; c < 3; c++) {
            const v = orig[4 * (yy * W + xx) + c],
              smooth =
                (v +
                  orig[4 * ((yy + 2) * W + xx - 1) + c] +
                  orig[4 * ((yy + 2) * W + xx + 1) + c]) /
                3;
            if (y <= jawAt[xx] + 3 && x >= 1016 && x <= 1140) {
              for (let off = 1; off <= 3; off++) {
                const rr = ((jawAt[x] + off - y0) * w + x - x0) * 4;
                if (rr >= 0 && rr < 4 * n && b[rr + 3] > 245) b[rr + c] = Math.round(smooth);
              }
            }
            b[4 * m + c] = Math.round(
              outline * (smooth * (1 - 0.25 * fade) + 0.19 * fade * f[t + c]),
            );
          }
        } else
          for (let c = 0; c < 3; c++)
            b[m * 4 + c] = Math.round((1 - wt) * orig[fallback + c] + wt * f[t + c]);
        b[m * 4 + 3] = 255;
        p.fill++;
        if (wt) p.cloud++;
      }
    }
    // Keep natural antialiasing and only stabilise near-opaque interior coverage in the rig.
    for (let a = 3; a < b.length; a += 4) if (b[a] >= 246) b[a] = 255;
    await fmt(b, w, h)
      .png()
      .toFile('rig/' + p.name + '.png');
    console.log(p.name, p.rect, p.count, p.fill, p.cloud);
  }
  let diff = 0,
    visible = 0;
  for (let j = 0; j < N; j++) {
    const i = j * 4;
    if (orig[i + 3]) visible++;
    if (
      rebuild[i + 3] !== orig[i + 3] ||
      (orig[i + 3] && rebuild.readUint32LE(i) !== orig.readUint32LE(i))
    )
      diff++;
  }
  assert.equal(diff, 0);
  console.log({ visible, diff });
  const meta = {
    canvas: [W, H],
    origin: [0, 0],
    src: 'master.png',
    sha256: sha(fs.readFileSync(source('master.png'))),
    visible,
    diff,
    parts,
  };
  fs.writeFileSync(
    'native/manifest.json',
    JSON.stringify({ ...meta, extra: 'subpixel.png' }, null, 2),
  );
  fs.writeFileSync('rig/manifest.json', JSON.stringify(meta, null, 2));
  // Native detail atlas with its own 4K coordinate origin. No scaling or whole-face swap.
  await sharp(source('api/03-face.png'))
    .extract({ left: 800, top: 450, width: 512, height: 400 })
    .png()
    .toFile('rig/closed-mouth.png');
  await sharp(source('master.png'))
    .extract({ left: 800, top: 450, width: 512, height: 400 })
    .png()
    .toFile('rig/original-detail.png');
  const tiles = [];
  for (const p of parts) {
    const tile = await sharp('native/' + p.name + '.png')
      .resize({ width: 270, height: 300, fit: 'inside' })
      .png()
      .toBuffer({ resolveWithObject: true });
    tiles.push({
      input: tile.data,
      left: 300 * (p.id % 5) + Math.floor((300 - tile.info.width) / 2),
      top: 320 * Math.floor(p.id / 5) + Math.floor((320 - tile.info.height) / 2),
    });
  }
  await sharp({ create: { width: 1500, height: 960, channels: 3, background: '#617384' } })
    .composite(tiles)
    .jpeg({ quality: 94 })
    .toFile('proof/parts.jpg');
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
