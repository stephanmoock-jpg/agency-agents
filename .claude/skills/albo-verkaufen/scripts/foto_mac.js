// Produktfoto auf dem Mac bearbeiten. Nur Bordmittel (Vision und Core Image), kein Download, kein Upload.
// osascript -l JavaScript foto_mac.js FOTO [AUSGABE.jpg] [--hintergrund weiss|ruhig|original] [--drehen GRAD] [--teile alle|1,2]
//   [--heller auto|0.5] [--neutral x,y] [--schaerfe 0.3] [--format quadrat|frei] [--ausschnitt x,y,b,h] [--groesse 1600]
// Alle Orte sind Anteile von 0 bis 1, gemessen von links oben im fertig gedrehten Foto. Freistellen braucht macOS 14 oder neuer.
ObjC.import('Vision'); ObjC.import('CoreImage'); ObjC.import('AppKit'); ObjC.import('ImageIO');

const R = (x, y, w, h) => $.CGRectMake(x, y, w, h);
const ext = (i) => ({ x: i.extent.origin.x, y: i.extent.origin.y, w: i.extent.size.width, h: i.extent.size.height });
const F = (name, img, o = {}) => {
  const f = $.CIFilter.filterWithName(name); f.setDefaults;
  if (img) f.setValueForKey(img, 'inputImage');
  for (const k in o) f.setValueForKey(o[k], k);
  return f.outputImage;
};
const verschieb = (i, x, y) => i.imageByApplyingTransform($.CGAffineTransformMakeTranslation(x, y));
const null0 = (i) => { const e = ext(i); return verschieb(i, -e.x, -e.y); };
const farbe = (r, g, b, a = 1) => $.CIImage.imageWithColor($.CIColor.colorWithRedGreenBlueAlpha(r, g, b, a));
const zahl = (v, name) => { const n = Number(v); if (!isFinite(n)) throw new Error(name + ' braucht eine Zahl'); return n; };

function pixel(ctx, img, seite) {
  const e = ext(img), s = seite / Math.max(e.w, e.h), b = Math.max(1, Math.round(e.w * s)), h = Math.max(1, Math.round(e.h * s));
  const klein = null0(img).imageByApplyingTransform($.CGAffineTransformMakeScale(b / e.w, h / e.h));
  const rep = $.NSBitmapImageRep.alloc.initWithCGImage(ctx.createCGImageFromRect(klein, R(0, 0, b, h)));
  const d = bytes(rep.representationUsingTypeProperties($.NSBitmapImageFileTypeBMP, $()).base64EncodedStringWithOptions(0).js), z4 = (n) => d[n] | d[n + 1] << 8 | d[n + 2] << 16 | d[n + 3] << 24;
  const start = z4(10), hoch = z4(22), schritt = (d[28] | d[29] << 8) / 8, zeile = Math.ceil(b * schritt / 4) * 4, p = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < b; x++) { const i = start + (hoch > 0 ? h - 1 - y : y) * zeile + x * schritt; p.push([d[i + 2] / 255, d[i + 1] / 255, d[i] / 255]); }
  return { b, h, p };
}
function bytes(t) { // viel schneller, als jeden Bildpunkt einzeln abzufragen
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', w = new Uint8Array(128), a = new Uint8Array(t.length * 3 / 4);
  for (let i = 0; i < 64; i++) w[abc.charCodeAt(i)] = i;
  for (let i = 0, j = 0; i < t.length; i += 4) { const n = w[t.charCodeAt(i)] << 18 | w[t.charCodeAt(i + 1)] << 12 | w[t.charCodeAt(i + 2)] << 6 | w[t.charCodeAt(i + 3)]; a[j++] = n >> 16; a[j++] = n >> 8 & 255; a[j++] = n & 255; }
  return a;
}
function kasten(k) {
  let x0 = 1, y0 = 1, x1 = 0, y1 = 0, n = 0;
  k.p.forEach((c, i) => { if (c[0] < .5) return; const x = i % k.b, y = Math.floor(i / k.b); n++; x0 = Math.min(x0, x / k.b); x1 = Math.max(x1, (x + 1) / k.b); y0 = Math.min(y0, y / k.h); y1 = Math.max(y1, (y + 1) / k.h); });
  return n ? { x0, y0, x1, y1, anteil: n / k.p.length } : null;
}
const r2 = (n) => Math.round(n * 100) / 100;

function run(argv) {
  const o = { hintergrund: 'weiss', drehen: '0', teile: 'alle', heller: 'auto', schaerfe: '0.3', format: '', groesse: '1600' }, dateien = [];
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) { dateien.push(argv[i]); continue; }
    const k = argv[i].slice(2);
    if (!['hintergrund', 'drehen', 'teile', 'heller', 'neutral', 'schaerfe', 'format', 'ausschnitt', 'groesse'].includes(k) || i + 1 >= argv.length) throw new Error('Unbekannt oder ohne Wert: ' + argv[i]);
    o[k] = argv[++i];
  }
  if (!dateien.length) throw new Error('Welches Foto?');
  if (!['weiss', 'ruhig', 'original'].includes(o.hintergrund)) throw new Error('--hintergrund weiss, ruhig oder original');
  const fm = $.NSFileManager.defaultManager, voll = (p) => $(p).stringByStandardizingPath.js;
  const ein = voll(dateien[0]), stamm = $(ein).stringByDeletingPathExtension.js;
  if (!fm.fileExistsAtPath(ein)) throw new Error('Nicht gefunden: ' + ein);
  let aus = dateien[1] ? voll(dateien[1]) : stamm + '-bearbeitet.jpg';
  const basis = $(aus).stringByDeletingPathExtension.js;
  for (let n = 2; fm.fileExistsAtPath(aus); n++) aus = basis + '-' + n + '.jpg'; // nie etwas überschreiben, auch nicht das Original
  const bericht = [], ctx = $.CIContext.context;

  let bild = $.CIImage.imageWithContentsOfURLOptions($.NSURL.fileURLWithPath(ein), $({ CIImageApplyOrientationProperty: true }));
  if (bild.isNil()) throw new Error('Das Foto lässt sich nicht öffnen.');
  bild = null0(bild);

  // Drehen, im Uhrzeigersinn
  const grad = zahl(o.drehen, '--drehen');
  const vor = ext(bild);
  if (grad) bild = null0(bild.imageByApplyingTransform($.CGAffineTransformMakeRotation(-grad * Math.PI / 180)));
  const schief = Math.abs(grad % 90) > .01;
  if (grad) { // fest ausrechnen, sonst erkennt Vision nichts
    const e = ext(bild), w = Math.floor(e.w), h = Math.floor(e.h);
    bild = $.CIImage.imageWithCGImage(ctx.createCGImageFromRect(bild.imageByCompositingOverImage(farbe(.5, .5, .5)), R(0, 0, w, h)));
  }

  // Freistellen auf dem Mac, das Foto verlässt den Rechner nicht
  let maske = null;
  if (o.hintergrund !== 'original') {
    const handler = $.VNImageRequestHandler.alloc.initWithCIImageOptions(bild, $());
    let erg = null;
    try { const q = $.VNGenerateForegroundInstanceMaskRequest.alloc.init; handler.performRequestsError($([q]), null); if (Number(q.results.count)) erg = q.results.objectAtIndex(0); } catch (e) { bericht.push('Freistellen ging nicht. Es braucht macOS 14 oder neuer. Meldung: ' + e.message); }
    if (!erg) { bericht.push('KEIN GEGENSTAND ERKANNT: Hintergrund bleibt, wie er ist.'); o.hintergrund = 'original'; }
    else {
      const machMaske = (satz) => null0($.CIImage.imageWithCVPixelBuffer(erg.generateScaledMaskForImageForInstancesFromRequestHandlerError(satz, handler, null)));
      const zahlen = Number(erg.allInstances.count);
      for (let i = 1; i <= zahlen; i++) { const k = kasten(pixel(ctx, machMaske($.NSIndexSet.indexSetWithIndex(i)), 160)); if (k) bericht.push(`Teil ${i}: links ${r2(k.x0)}, oben ${r2(k.y0)}, rechts ${r2(k.x1)}, unten ${r2(k.y1)}, ${Math.round(k.anteil * 100)} % vom Bild`); }
      let satz = erg.allInstances;
      if (o.teile !== 'alle') { satz = $.NSMutableIndexSet.indexSet; for (const t of o.teile.split(',')) { const n = zahl(t, '--teile'); if (n < 1 || n > zahlen) throw new Error('Teil ' + t + ' gibt es nicht'); satz.addIndex(n); } }
      maske = machMaske(satz);
    }
  }

  // Licht und Farbstich gelten immer fürs ganze Bild gleich. Der Gegenstand wird nie einzeln verändert.
  const roh = bild;
  if (o.neutral) {
    const [nx, ny] = o.neutral.split(',').map((v) => zahl(v, '--neutral')), e = ext(bild), s = Math.max(6, e.w * .01);
    const m = pixel(ctx, bild.imageByCroppingToRect(R(nx * e.w - s, (1 - ny) * e.h - s, 2 * s, 2 * s)), 8).p;
    const lin = (v) => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
    const d = [0, 1, 2].map((c) => m.reduce((a, q) => a + lin(q[c]), 0) / m.length), g = .2126 * d[0] + .7152 * d[1] + .0722 * d[2];
    const f = d.map((v) => g / Math.max(v, .001)), v4 = (a, b, c) => $.CIVector.vectorWithXYZW(a, b, c, 0);
    if (Math.max(...f) > 1.7 || Math.min(...f) < .65 || g < .02) bericht.push('FARBSTICH NICHT GEÄNDERT: Die Stelle ist farbig oder zu dunkel, sie taugt nicht als neutral.');
    else {
      bild = F('CIColorMatrix', bild, { inputRVector: v4(f[0], 0, 0), inputGVector: v4(0, f[1], 0), inputBVector: v4(0, 0, f[2]) });
      bericht.push('Farbstich: Rot ×' + r2(f[0]) + ', Grün ×' + r2(f[1]) + ', Blau ×' + r2(f[2]));
    }
  }
  let ev;
  if (o.heller === 'auto') {
    const l = pixel(ctx, bild, 96).p.map((c) => .2126 * c[0] + .7152 * c[1] + .0722 * c[2]).sort((a, b) => a - b), hell = Math.max(.05, l[Math.floor(l.length * .99)]);
    ev = Math.min(1, Math.max(0, 2.2 * Math.log2(.93 / hell)));
  } else ev = zahl(o.heller, '--heller');
  if (Math.abs(ev) > .02) bild = F('CIExposureAdjust', bild, { inputEV: ev });
  bericht.push('Helligkeit: ' + (ev >= 0 ? '+' : '') + r2(ev) + ' Blenden');
  const sch = zahl(o.schaerfe, '--schaerfe');
  if (sch > 0) bild = F('CISharpenLuminance', bild, { inputSharpness: Math.min(sch, 1), inputRadius: 1.6 });

  if (!o.format) o.format = maske ? 'quadrat' : 'frei';
  const G = Math.min(4000, Math.max(500, zahl(o.groesse, '--groesse'))), E = ext(roh);
  let fertig;
  if (maske) {
    const k = kasten(pixel(ctx, maske, 400));
    const rand = [[k.x0 < .008, 'links'], [k.y0 < .008, 'oben'], [k.x1 > .992, 'rechts'], [k.y1 > .992, 'unten']].filter((z) => z[0]).map((z) => z[1]);
    if (rand.length) bericht.push('ACHTUNG: Der Gegenstand ist im Foto abgeschnitten (' + rand.join(', ') + '). Besser neu fotografieren.');
    // Kante glätten: weich zeichnen und wieder anziehen, minimal nach innen, damit kein Rand vom alten Hintergrund bleibt
    const v = $.CIVector.vectorWithXYZW(2.6, 0, 0, 0), m = -.95;
    const fein = F('CIColorClamp', F('CIColorMatrix', F('CIGaussianBlur', maske.imageByClampingToExtent, { inputRadius: Math.max(1, E.w / 650) }), { inputRVector: v, inputGVector: v, inputBVector: v, inputBiasVector: $.CIVector.vectorWithXYZW(m, m, m, 0) })).imageByCroppingToRect(R(0, 0, E.w, E.h));
    const frei = F('CIBlendWithMask', bild.imageByCroppingToRect(R(0, 0, E.w, E.h)), { inputBackgroundImage: $.CIImage.emptyImage, inputMaskImage: fein });
    const kb = (k.x1 - k.x0) * E.w, kh = (k.y1 - k.y0) * E.h;
    const B = o.format === 'quadrat' ? G : Math.round(kb >= kh ? G : G * Math.max(.6, kb / kh)), H = o.format === 'quadrat' ? G : Math.round(kh >= kb ? G : G * Math.max(.6, kh / kb));
    const s = Math.min(B * .84 / kb, H * .84 / kh);
    if (s > 1.6) bericht.push('ACHTUNG: Der Gegenstand ist im Foto klein und wird unscharf. Besser näher rangehen.');
    const setz = (i) => i.imageByApplyingTransform($.CGAffineTransformMake(s, 0, 0, s, B / 2 - (k.x0 + k.x1) / 2 * E.w * s, H / 2 - (1 - (k.y0 + k.y1) / 2) * E.h * s));
    const ding = setz(frei);
    const alsSchatten = (st, blur, dy) => verschieb(F('CIGaussianBlur', F('CIColorMatrix', ding, { inputRVector: $.CIVector.vectorWithXYZW(0, 0, 0, 0), inputGVector: $.CIVector.vectorWithXYZW(0, 0, 0, 0), inputBVector: $.CIVector.vectorWithXYZW(0, 0, 0, 0), inputAVector: $.CIVector.vectorWithXYZW(0, 0, 0, st) }), { inputRadius: blur * G }), 0, -dy * G);
    const grund = o.hintergrund === 'weiss' ? farbe(1, 1, 1) : F('CILinearGradient', null, { inputPoint0: $.CIVector.vectorWithXY(0, H), inputPoint1: $.CIVector.vectorWithXY(0, 0), inputColor0: $.CIColor.colorWithRedGreenBlueAlpha(.95, .95, .945, 1), inputColor1: $.CIColor.colorWithRedGreenBlueAlpha(.84, .84, .83, 1) });
    fertig = ding.imageByCompositingOverImage(alsSchatten(.3, .006, .005).imageByCompositingOverImage(alsSchatten(.2, .022, .016).imageByCompositingOverImage(grund))).imageByCroppingToRect(R(0, 0, B, H));
    // Prüfbild: Alles Rote fällt weg.
    const rot = farbe(1, .1, .1, .62).imageByCroppingToRect(R(0, 0, E.w, E.h)).imageByCompositingOverImage(roh), ps = Math.min(1, 1200 / Math.max(E.w, E.h));
    const pr = F('CIBlendWithMask', roh, { inputBackgroundImage: rot, inputMaskImage: maske }).imageByApplyingTransform($.CGAffineTransformMakeScale(ps, ps));
    const pfad = $(aus).stringByDeletingPathExtension.js + '-pruefbild.jpg';
    schreib(ctx, pr.imageByCroppingToRect(R(0, 0, Math.floor(E.w * ps), Math.floor(E.h * ps))), pfad, .85); bericht.push('Prüfbild: ' + pfad);
  } else {
    let a = R(0, 0, E.w, E.h);
    if (o.ausschnitt) { const [x, y, b, h] = o.ausschnitt.split(',').map((v) => zahl(v, '--ausschnitt')); a = R(x * E.w, (1 - y - h) * E.h, b * E.w, h * E.h); }
    else if (schief) { // größtes Rechteck ohne leere Ecken, gleiches Seitenverhältnis
      const w = Math.abs(((grad % 180) + 180) % 180), t = (w > 90 ? 180 - w : w) * Math.PI / 180, q = w > 45 && w < 135, bw = q ? vor.h : vor.w, bh = q ? vor.w : vor.h, u = q ? Math.PI / 2 - t : t;
      const f = Math.min(bw / (bw * Math.cos(u) + bh * Math.sin(u)), bh / (bw * Math.sin(u) + bh * Math.cos(u)));
      a = R((E.w - bw * f) / 2, (E.h - bh * f) / 2, bw * f, bh * f);
    }
    if (o.format === 'quadrat') { const q = Math.min(a.size.width, a.size.height); a = R(a.origin.x + (a.size.width - q) / 2, a.origin.y + (a.size.height - q) / 2, q, q); }
    const s = Math.min(1, G / Math.max(a.size.width, a.size.height));
    fertig = null0(bild.imageByCroppingToRect(a)).imageByApplyingTransform($.CGAffineTransformMakeScale(s, s)).imageByCroppingToRect(R(0, 0, Math.floor(a.size.width * s), Math.floor(a.size.height * s)));
  }
  schreib(ctx, fertig, aus, .92);
  return ['Fertig: ' + aus, 'Original unverändert: ' + ein, ...bericht].join('\n');
}

function schreib(ctx, img, pfad, guete) { // ohne Aufnahmeort und andere Fotodaten
  const e = ext(img), cg = ctx.createCGImageFromRect(img, R(e.x, e.y, e.w, e.h));
  const daten = $.NSBitmapImageRep.alloc.initWithCGImage(cg).representationUsingTypeProperties($.NSBitmapImageFileTypeJPEG, $({ NSImageCompressionFactor: guete }));
  if (!daten.writeToFileAtomically(pfad, true)) throw new Error('Speichern ging nicht: ' + pfad);
}
