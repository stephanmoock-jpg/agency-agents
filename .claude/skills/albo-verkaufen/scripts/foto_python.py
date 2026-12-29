"""Produktfoto bearbeiten, wenn kein Mac da ist, zum Beispiel im normalen Claude. Kein Download, kein Upload.

python3 foto_python.py FOTO [AUSGABE.jpg] --rahmen x,y,b,h [--weg x,y,b,h ...] [--dabei x,y,b,h ...]
    [--hintergrund weiss|ruhig|original] [--drehen GRAD] [--heller auto|0.5] [--neutral x,y] [--schaerfe 0.3]
    [--format quadrat|frei] [--ausschnitt x,y,b,h] [--groesse 1600]

Alle Orte sind Anteile von 0 bis 1, gemessen von links oben im fertig gedrehten Foto. --rahmen umschließt den ganzen
Gegenstand knapp. --weg nennt Stellen, die sicher Hintergrund sind, --dabei Stellen, die sicher zum Gegenstand gehören.
Braucht Pillow und numpy, zum Freistellen auch scipy und scikit-learn.
"""
import argparse, math, os, sys

try:
    import numpy as np
    from PIL import Image, ImageDraw, ImageFilter, ImageOps
except ImportError as e:
    sys.exit(f"HIER GEHT ES NICHT: {e.name} fehlt. Nichts installieren, ohne zu fragen.")


def kasten(text):
    w = [float(v) for v in text.split(",")]
    if len(w) != 4 or min(w) < 0 or w[2] <= 0 or w[3] <= 0:
        raise argparse.ArgumentTypeError("x,y,b,h als Anteile von 0 bis 1")
    return w


def punkt(text):
    w = [float(v) for v in text.split(",")]
    if len(w) != 2:
        raise argparse.ArgumentTypeError("x,y als Anteile von 0 bis 1")
    return w


def freistellen(bild, rahmen, weg, dabei):
    """Trennt Gegenstand und Hintergrund nach Farbe und Kanten (GrabCut-Verfahren, klein gerechnet, dann verfeinert)."""
    from scipy import ndimage, sparse
    from scipy.sparse.csgraph import breadth_first_order, maximum_flow
    from sklearn.mixture import GaussianMixture

    klein = bild.copy()
    klein.thumbnail((360, 360), Image.LANCZOS)
    f = np.asarray(klein.filter(ImageFilter.GaussianBlur(0.6)), float) / 255
    h, b = f.shape[:2]
    n = h * b

    def fleck(k):
        m = np.zeros((h, b), bool)
        m[round(k[1] * h):max(round(k[1] * h) + 1, round((k[1] + k[3]) * h)), round(k[0] * b):max(round(k[0] * b) + 1, round((k[0] + k[2]) * b))] = True
        return m

    sicher_weg = ~fleck(rahmen)
    for k in weg:
        sicher_weg |= fleck(k)
    sicher_da = np.zeros((h, b), bool)
    for k in dabei:
        sicher_da |= fleck(k)
    sicher_weg &= ~sicher_da
    if sicher_weg.sum() < 50:
        sys.exit("Der Rahmen lässt keinen Hintergrund übrig. Knapper setzen.")

    nr = np.arange(n).reshape(h, b)
    paare = [(nr[:, :-1], nr[:, 1:], 1), (nr[:-1], nr[1:], 1), (nr[:-1, :-1], nr[1:, 1:], 2 ** .5), (nr[:-1, 1:], nr[1:, :-1], 2 ** .5)]
    p, flach = f.reshape(-1, 3), f.reshape(-1, 3)
    d2 = [((p[i.ravel()] - p[j.ravel()]) ** 2).sum(1) for i, j, _ in paare]
    beta = 1 / max(1e-6, 2 * np.concatenate(d2).mean())
    von = np.concatenate([i.ravel() for i, _, _ in paare])
    nach = np.concatenate([j.ravel() for _, j, _ in paare])
    band = np.concatenate([50 * np.exp(-beta * d) / s for d, (_, _, s) in zip(d2, paare)])

    zufall = np.random.default_rng(1)
    da = ~sicher_weg
    for _ in range(6):
        kosten = []
        for m in (da, ~da):
            w = flach[m.ravel()]
            if len(w) < 30:
                return None
            w = w[zufall.choice(len(w), min(6000, len(w)), replace=False)]
            kosten.append(-GaussianMixture(5, reg_covar=2e-4, random_state=1, max_iter=60).fit(w).score_samples(flach))
        tief = np.minimum(*kosten)
        zum_ding, zum_grund = np.clip(kosten[1] - tief, 0, 60), np.clip(kosten[0] - tief, 0, 60)
        zum_ding[sicher_weg.ravel()], zum_grund[sicher_weg.ravel()] = 0, 9000
        zum_ding[sicher_da.ravel()], zum_grund[sicher_da.ravel()] = 9000, 0
        q, s, alle = n, n + 1, nr.ravel()
        z = np.concatenate([von, nach, np.full(n, q), alle])
        sp = np.concatenate([nach, von, alle, np.full(n, s)])
        kap = (np.concatenate([band, band, zum_ding, zum_grund]) * 100).astype(np.int32)
        netz = sparse.csr_matrix((kap, (z, sp)), shape=(n + 2, n + 2))
        rest = (netz - maximum_flow(netz, q, s).flow).tocsr()
        rest.data[rest.data < 0] = 0
        rest.eliminate_zeros()
        neu = np.zeros(n + 2, bool)
        neu[breadth_first_order(rest, q, return_predecessors=False)] = True
        neu = neu[:n].reshape(h, b)
        gleich = (neu != da).mean() < .0005
        da = neu
        if gleich:
            break

    # Krümel und kleine Löcher weg
    teile, zahl = ndimage.label(da)
    if not zahl:
        return None
    gross = ndimage.sum(da, teile, range(1, zahl + 1))
    da = np.isin(teile, [i + 1 for i, g in enumerate(gross) if g > max(gross) * .02])
    loch, zahl = ndimage.label(~da)
    if zahl:
        g = ndimage.sum(~da, loch, range(1, zahl + 1))
        da |= np.isin(loch, [i + 1 for i, v in enumerate(g) if v < n * .0004])

    # Kante am großen Foto ausrichten
    B, H = bild.size
    grau = np.asarray(bild.convert("L"), float) / 255
    m = np.asarray(Image.fromarray((da * 255).astype("uint8")).resize((B, H), Image.BICUBIC), float) / 255
    r = max(3, round(max(B, H) / 360 * 1.6))
    mittel = lambda x: ndimage.uniform_filter(x, 2 * r + 1)
    mg, mm = mittel(grau), mittel(m)
    a = (mittel(grau * m) - mg * mm) / (mittel(grau * grau) - mg * mg + 2e-4)
    fein = mittel(a) * grau + mittel(mm - a * mg)
    return np.clip((ndimage.gaussian_filter(fein, max(.7, B / 1500)) - .5) * 2.6 + .42, 0, 1)


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument("foto")
    a.add_argument("ausgabe", nargs="?")
    a.add_argument("--hintergrund", choices=["weiss", "ruhig", "original"], default="weiss")
    a.add_argument("--rahmen", type=kasten)
    a.add_argument("--weg", type=kasten, action="append", default=[])
    a.add_argument("--dabei", type=kasten, action="append", default=[])
    a.add_argument("--drehen", type=float, default=0)
    a.add_argument("--heller", default="auto")
    a.add_argument("--neutral", type=punkt)
    a.add_argument("--schaerfe", type=float, default=.3)
    a.add_argument("--format", choices=["quadrat", "frei"])
    a.add_argument("--ausschnitt", type=kasten)
    a.add_argument("--groesse", type=int, default=1600)
    o = a.parse_args()

    if not os.path.isfile(o.foto):
        sys.exit("Nicht gefunden: " + o.foto)
    ziel = os.path.splitext(o.ausgabe or os.path.splitext(o.foto)[0] + "-bearbeitet.jpg")[0]
    aus, n = ziel + ".jpg", 2
    while os.path.exists(aus):  # nie etwas überschreiben, auch nicht das Original
        aus, n = f"{ziel}-{n}.jpg", n + 1
    try:
        bild = ImageOps.exif_transpose(Image.open(o.foto)).convert("RGB")
    except Exception:
        sys.exit("Das Foto lässt sich nicht öffnen. iPhone-Fotos im Format HEIC bitte als JPG schicken.")
    bild.thumbnail((3000, 3000), Image.LANCZOS)
    bericht = []

    vor = bild.size
    if o.drehen:
        bild = bild.rotate(-o.drehen, Image.BICUBIC, expand=True)
    B, H = bild.size

    alpha = None
    if o.hintergrund != "original":
        if not o.rahmen:
            sys.exit("Zum Freistellen fehlt --rahmen x,y,b,h um den ganzen Gegenstand.")
        try:
            alpha = freistellen(bild, o.rahmen, o.weg, o.dabei)
            if alpha is None or not .005 < alpha.mean() < .97:
                alpha = None
                bericht.append("FREISTELLEN NICHT GELUNGEN: Hintergrund bleibt, wie er ist.")
        except ImportError as e:
            bericht.append(f"FREISTELLEN GEHT HIER NICHT ({e.name} fehlt): Hintergrund bleibt, wie er ist.")

    # Licht und Farbstich gelten immer fürs ganze Bild gleich. Der Gegenstand wird nie einzeln verändert.
    x = np.asarray(bild, float) / 255
    lin = np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4)
    gewicht = np.array([.2126, .7152, .0722])
    if o.neutral:
        s, nx, ny = max(6, round(B * .01)), round(o.neutral[0] * B), round(o.neutral[1] * H)
        d = lin[max(0, ny - s):ny + s, max(0, nx - s):nx + s].reshape(-1, 3).mean(0)
        f = d @ gewicht / np.maximum(d, .001)
        if f.max() > 1.7 or f.min() < .65 or d @ gewicht < .02:
            bericht.append("FARBSTICH NICHT GEÄNDERT: Die Stelle ist farbig oder zu dunkel, sie taugt nicht als neutral.")
        else:
            lin = lin * f
            bericht.append("Farbstich: Rot ×%.2f, Grün ×%.2f, Blau ×%.2f" % tuple(f))
    if o.heller == "auto":
        hell = max(.05, float(np.quantile(np.clip(np.where(lin <= .0031308, lin * 12.92, 1.055 * np.maximum(lin, 0) ** (1 / 2.4) - .055), 0, 1) @ gewicht, .99)))
        ev = min(1, max(0, 2.2 * math.log2(.93 / hell)))
    else:
        ev = float(o.heller)
    lin = np.clip(lin * 2 ** ev, 0, 1)
    bericht.append("Helligkeit: %+.2f Blenden" % ev)
    neu = Image.fromarray((np.where(lin <= .0031308, lin * 12.92, 1.055 * lin ** (1 / 2.4) - .055) * 255 + .5).astype("uint8"))
    if o.schaerfe > 0:
        neu = neu.filter(ImageFilter.UnsharpMask(1.6, round(min(o.schaerfe, 1) * 160), 2))

    o.format = o.format or ("frei" if alpha is None else "quadrat")
    G = min(4000, max(500, o.groesse))
    if alpha is not None:
        ys, xs = np.where(alpha > .5)
        x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        rand = [w for t, w in ((x0 < B * .008, "links"), (y0 < H * .008, "oben"), (x1 > B * .992, "rechts"), (y1 > H * .992, "unten")) if t]
        if rand:
            bericht.append("ACHTUNG: Der Gegenstand ist im Foto abgeschnitten (" + ", ".join(rand) + "). Besser neu fotografieren.")
        kb, kh = x1 - x0, y1 - y0
        FB = G if o.format == "quadrat" or kb >= kh else round(G * max(.6, kb / kh))
        FH = G if o.format == "quadrat" or kh >= kb else round(G * max(.6, kh / kb))
        s = min(FB * .84 / kb, FH * .84 / kh)
        if s > 1.6:
            bericht.append("ACHTUNG: Der Gegenstand ist im Foto klein und wird unscharf. Besser näher rangehen.")
        masse = (max(1, round(kb * s)), max(1, round(kh * s)))
        ding = neu.crop((x0, y0, x1, y1)).resize(masse, Image.LANCZOS)
        am = Image.fromarray((alpha * 255).astype("uint8")).crop((x0, y0, x1, y1)).resize(masse, Image.LANCZOS)
        ort = ((FB - masse[0]) // 2, (FH - masse[1]) // 2)
        if o.hintergrund == "weiss":
            grund = Image.new("RGB", (FB, FH), "white")
        else:
            v = np.linspace(242, 214, FH)[:, None, None] * np.array([1, 1, .993])
            grund = Image.fromarray(np.broadcast_to(v, (FH, FB, 3)).astype("uint8"))
        for staerke, weich, tiefer in ((.2, .022, .016), (.3, .006, .005)):
            sch = Image.new("L", (FB, FH))
            sch.paste(am, (ort[0], ort[1] + round(tiefer * G)))
            sch = sch.filter(ImageFilter.GaussianBlur(weich * G)).point(lambda p: round(p * staerke))
            grund.paste((0, 0, 0), (0, 0), sch)
        grund.paste(ding, ort, am)
        fertig = grund
        # Prüfbild: Alles Rote fällt weg. Das Raster zeigt die Anteile für --weg und --dabei.
        ro = np.asarray(bild, float)
        rot = ro * .38 + np.array([255, 25, 25]) * .62
        pr = Image.fromarray((ro * alpha[..., None] + rot * (1 - alpha[..., None])).astype("uint8"))
        pr.thumbnail((1200, 1200))
        z = ImageDraw.Draw(pr)
        for i in range(1, 10):
            px, py = round(pr.width * i / 10), round(pr.height * i / 10)
            z.line((px, 0, px, pr.height), fill=(255, 255, 0))
            z.line((0, py, pr.width, py), fill=(255, 255, 0))
            for ort in ((px + 3, 2), (2, py + 2)):
                z.rectangle((ort[0] - 2, ort[1] - 1, ort[0] + 17, ort[1] + 11), fill="black")
                z.text(ort, f"{i / 10:.1f}", fill=(255, 255, 0))
        pp = os.path.splitext(aus)[0] + "-pruefbild.jpg"
        pr.save(pp, quality=85)
        bericht.append("Prüfbild: " + pp)
    else:
        k = [0, 0, B, H]
        if o.ausschnitt:
            c = o.ausschnitt
            k = [c[0] * B, c[1] * H, min(1, c[0] + c[2]) * B, min(1, c[1] + c[3]) * H]
        elif abs(o.drehen % 90) > .01:  # größtes Rechteck ohne leere Ecken
            w = o.drehen % 180
            quer = 45 < w < 135
            t = math.radians(abs(w - 90) if quer else min(w, 180 - w))
            bw, bh = vor[::-1] if quer else vor
            f = min(bw / (bw * math.cos(t) + bh * math.sin(t)), bh / (bw * math.sin(t) + bh * math.cos(t)))
            k = [(B - bw * f) / 2, (H - bh * f) / 2, (B + bw * f) / 2, (H + bh * f) / 2]
        if o.format == "quadrat":
            q = min(k[2] - k[0], k[3] - k[1])
            mx, my = (k[0] + k[2]) / 2, (k[1] + k[3]) / 2
            k = [mx - q / 2, my - q / 2, mx + q / 2, my + q / 2]
        fertig = neu.crop([round(v) for v in k])
        fertig.thumbnail((G, G), Image.LANCZOS)
    fertig.save(aus, quality=92)  # ohne Aufnahmeort und andere Fotodaten
    print("\n".join(["Fertig: " + aus, "Original unverändert: " + o.foto, *bericht]))


if __name__ == "__main__":
    main()
