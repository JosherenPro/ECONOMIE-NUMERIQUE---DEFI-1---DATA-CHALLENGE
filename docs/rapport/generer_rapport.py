"""Génère Rapport_Defi1.pptx à partir de backend/data/processed/ (aucun chiffre saisi à la main).

    pip install python-pptx      # hors dépendances du projet
    python docs/rapport/generer_rapport.py
"""
import csv
import json
import math
from pathlib import Path

from lxml import etree
from pptx import Presentation
from pptx.chart.data import CategoryChartData
from pptx.enum.chart import XL_CHART_TYPE, XL_LABEL_POSITION, XL_LEGEND_POSITION, XL_TICK_LABEL_POSITION, XL_TICK_MARK
from pptx.enum.dml import MSO_PATTERN, MSO_THEME_COLOR as T
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml import parse_xml
from pptx.oxml.ns import qn
from pptx.util import Inches, Pt

ICI = Path(__file__).resolve().parent
DATA = ICI.parents[1] / "backend/data/processed"
C = json.loads((DATA / "cache.json").read_text(encoding="utf-8"))
N, CANTONS = C["national"], C["cantons"]
GEO = json.loads((DATA / "cantons.geojson").read_text(encoding="utf-8"))["features"]
REG_GEO = json.loads((DATA / "regions.geojson").read_text(encoding="utf-8"))["features"]

THEME = {"dk1": "0F1A16", "lt1": "FFFFFF", "dk2": "0B4A3F", "lt2": "EEF3F0", "accent1": "0B8060",
         "accent2": "D9622B", "accent3": "6A4CE2", "accent4": "E3A81C", "accent5": "A3AEA8", "accent6": "4A554F",
         "hlink": "0B8060", "folHlink": "6A4CE2"}
ENCRE, BLANC, FONCE, CLAIR = T.TEXT_1, T.BACKGROUND_1, T.TEXT_2, T.BACKGROUND_2
VERT, ORANGE, VIOLET, OR, GRIS, ENCRE2 = T.ACCENT_1, T.ACCENT_2, T.ACCENT_3, T.ACCENT_4, T.ACCENT_5, T.ACCENT_6
NB = "\u00a0"


def typo(t):
    return t.replace("'", "’")


def ent(n):
    return f"{round(n):,}".replace(",", NB)


def dec(v, d=1):
    return f"{v:.{d}f}".replace(".", ",")


def pct(v, d=1):
    return dec(v, d) + NB + "%"


# ---------- chiffres dérivés ----------
def verifier(condition, message):
    if not condition:
        raise SystemExit(f"Une phrase du rapport n'est plus vraie : {message}")


reg = {r["region"]: r for r in C["regions"]}
ordre_reg = sorted(reg, key=lambda r: -reg[r]["couverture_mobile_ponderee_pct"])
zb = [c for c in CANTONS if c["zone_blanche"]]
zb_confirmees = [c for c in zb if not c["zone_blanche_a_verifier"]]
zeros = [c for c in CANTONS if c["couverture_mobile_pct"] == 0]
zeros_mm = [c for c in zeros if c["n_mobile_money"] > 0]
centrale_sans = reg["Centrale"]["population_sans_reseau"]
centrale_sans_zero = sum(c["population_sans_reseau"] for c in zeros if c["region"] == "Centrale")
top10 = sorted(CANTONS, key=lambda c: -c["score_priorite"])[:10]
top10_verif = [c for c in top10 if c["zone_blanche_a_verifier"]]
mieux_dotes = sorted(CANTONS, key=lambda c: -c["n_mobile_money"])[: round(len(CANTONS) / 10)]
part_mieux = 100 * sum(c["n_mobile_money"] for c in mieux_dotes) / N["n_mobile_money"]
pop_mieux = 100 * sum(c["population"] for c in mieux_dotes) / N["population"]
communs = [s["top20_communs"] for s in C["score_priorite"]["sensibilite"]]
poids = C["score_priorite"]["poids"]
ecart_mm = next(p for p in poids if p["cle"] == "ecart_mm")
sans_mm_variante = next(s for s in C["score_priorite"]["sensibilite"] if s["poids"]["ecart_mm"] == 0)
bench = C["benchmark"]["comparison"]
findex = C["benchmark"]["findex"]["comparison"]
togo_f = next(p for p in findex if p["iso"] == "TGO")
togo_b = next(p for p in bench if p["iso"] == "TGO")
ecarts_fh = {p["iso"]: p["compte_mobile_hommes"] - p["compte_mobile_femmes"] for p in findex}
alertes = C["quality"]["Q2"]["alertes"]
courbe = {p["sites"]: p for p in C["optimisation"]["curve"]}
agences_op = [sum(c[k] for c in CANTONS) for k in ("n_agences_togocom", "n_agences_moov")]
part = lambda r, k, t: 100 * reg[r][k] / N[t]  # noqa: E731
q4 = C["quality"]["Q4"]

# Les titres et phrases écrits en mots sont contrôlés ici ; le script s'arrête si les données changent.
verifier(len(CANTONS) == 396 and len(zb) == N["zones_blanches_n"] == 38, "38 zones blanches")
verifier(2 * N["zones_blanches_a_verifier_n"] == len(zb) == 38, "la moitié des zones blanches est à vérifier")
verifier(len(top10_verif) == 5, "cinq des dix premiers cantons sont à vérifier")
verifier(ordre_reg[-1] == "Centrale", "la Centrale est la région la moins couverte")
verifier(89.5 <= N["couverture_combinee_pct"] < 90.5, "neuf habitants sur dix près d'un service")
verifier(68 < part_mieux < 72 and abs(part_mieux - N["top10_part_pct"]) < 0.5, "près de 70 % des points")
verifier(max(ecarts_fh, key=ecarts_fh.get) == "TGO", "écart femmes-hommes le plus fort au Togo")
verifier(max(findex, key=lambda p: p["agents_trop_loin"])["iso"] == "TGO", "agents trop loin : maximum au Togo")
verifier(min(bench, key=lambda p: p["mobile_subs_p100"])["iso"] == "TGO", "abonnements : minimum au Togo")
verifier(sum(c["n_datacenters"] for c in CANTONS if c["prefecture"] == "Golfe") == N["n_datacenters"] == 3, "3 centres dans le Golfe")
verifier(part("Maritime", "n_agences", "n_agences") > 50, "plus de la moitié des agences en Maritime")
verifier(part("Savanes", "n_agences", "n_agences") < part("Savanes", "population", "population") / 2, "Savanes : moitié moins")
verifier(len(alertes) == 7 and len(poids) == 4, "7 préfectures en alerte, 4 termes")
verifier([p["poids_pct"] for p in poids] == [40, 30, 15, 15], "poids 40/30/15/15")
with open(DATA / "table_canton.csv", encoding="utf-8-sig") as f:
    lignes = list(csv.DictReader(f))
verifier(len(lignes) == 396 and sum(round(float(r["population"])) for r in lignes) == N["population"], "table_canton.csv = cache.json")


# ---------- thème et mises en page ----------
prs = Presentation()
prs.slide_width, prs.slide_height = Inches(13.333), Inches(7.5)
prs.core_properties.title = "Atlas du numérique du Togo — rapport du Défi 1"
prs.core_properties.author = ""
prs.core_properties.language = "fr-FR"
MASTER = prs.slide_master
theme_part = next(r.target_part for r in MASTER.part.rels.values() if r.reltype.endswith("/theme"))
theme = etree.fromstring(theme_part.blob)
A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
theme.set("name", "Atlas du numérique")
for nom, hexa in THEME.items():
    el = theme.find(f".//{A}clrScheme/{A}{nom}")
    el.clear()
    etree.SubElement(el, A + "srgbClr", val=hexa)
for f in ("majorFont", "minorFont"):
    theme.find(f".//{A}{f}/{A}latin").set("typeface", "Calibri")
theme_part._blob = etree.tostring(theme, xml_declaration=True, encoding="UTF-8", standalone=True)

L_TITRE, L_CARTE, L_SEUL = (prs.slide_layouts[i] for i in (0, 1, 5))
for lay in list(prs.slide_layouts):
    if lay not in (L_TITRE, L_CARTE, L_SEUL):
        prs.slide_layouts.remove(lay)
L_TITRE.name, L_CARTE.name, L_SEUL.name = "Ouverture", "Titre et carte", "Titre et contenu"


def place(sh, x, y, w, h):
    sh.left, sh.top, sh.width, sh.height = (Inches(v) for v in (x, y, w, h))


def style_ph(sh, taille, gras, couleur, ancre="t"):
    """Style porté par le modèle : les diapositives en héritent."""
    body = sh._element.txBody
    bp = body.find(qn("a:bodyPr"))
    for k in ("lIns", "rIns", "tIns", "bIns"):
        bp.set(k, "0")
    bp.set("anchor", ancre)
    for ch in list(bp):
        bp.remove(ch)
    ls = body.find(qn("a:lstStyle"))
    for ch in list(ls):
        ls.remove(ch)
    ls.append(parse_xml(
        f'<a:lvl1pPr xmlns:a="{A[1:-1]}" marL="0" indent="0" algn="l"><a:lnSpc><a:spcPct val="95000"/></a:lnSpc><a:buNone/>'
        f'<a:defRPr sz="{taille * 100}" b="{int(gras)}"><a:solidFill><a:schemeClr val="{couleur}"/></a:solidFill></a:defRPr></a:lvl1pPr>'))


for holder in (MASTER, L_TITRE, L_CARTE, L_SEUL):
    for sh in list(holder.placeholders):
        t = sh.placeholder_format.type
        if sh.placeholder_format.idx in (10, 11, 12) or str(t).split(" ")[0] in ("DATE", "FOOTER", "SLIDE_NUMBER") \
                or (holder is L_CARTE and sh.placeholder_format.idx == 1):
            sh._element.getparent().remove(sh._element)
for sh in MASTER.placeholders:
    if sh.placeholder_format.idx == 0:
        place(sh, 0.6, 0.45, 12.13, 1.1)
        style_ph(sh, 28, True, "tx2")
    else:
        place(sh, 0.6, 1.8, 12.13, 4.9)
for lay, larg in ((L_CARTE, 8.4), (L_SEUL, 12.13)):
    tit = lay.placeholders[0]
    place(tit, 0.6, 0.45, larg, 1.1)
    style_ph(tit, 28, True, "tx2")
    lay.shapes._spTree.append(parse_xml(
        f'<p:sp xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="{A[1:-1]}"><p:nvSpPr>'
        '<p:cNvPr id="90" name="Source"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" sz="quarter" idx="13"/></p:nvPr>'
        f'</p:nvSpPr><p:spPr><a:xfrm><a:off x="{Inches(0.6)}" y="{Inches(6.92)}"/><a:ext cx="{Inches(larg if larg < 9 else 11.2)}" cy="{Inches(0.3)}"/></a:xfrm></p:spPr>'
        '<p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="fr-FR"/><a:t>Source</a:t></a:r></a:p></p:txBody></p:sp>'))
    style_ph([s for s in lay.placeholders if s.placeholder_format.idx == 13][0], 11, False, "accent6", "b")
    lay.shapes._spTree.append(parse_xml(
        f'<p:sp xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="{A[1:-1]}"><p:nvSpPr>'
        '<p:cNvPr id="91" name="Numéro"/><p:cNvSpPr txBox="1"/><p:nvPr userDrawn="1"/></p:nvSpPr><p:spPr>'
        f'<a:xfrm><a:off x="{Inches(12.13)}" y="{Inches(6.92)}"/><a:ext cx="{Inches(0.6)}" cy="{Inches(0.3)}"/></a:xfrm>'
        '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr lIns="0" rIns="0" tIns="0" bIns="0" anchor="b"/>'
        '<a:lstStyle/><a:p><a:pPr algn="r"/><a:fld id="{B6F15528-21DE-4FAA-801E-634DDDAF4B2B}" type="slidenum"><a:rPr lang="fr-FR" sz="1100">'
        '<a:solidFill><a:schemeClr val="accent6"/></a:solidFill></a:rPr><a:t>‹#›</a:t></a:fld></a:p></p:txBody></p:sp>'))
L_TITRE.background.fill.solid()
L_TITRE.background.fill.fore_color.theme_color = FONCE
for sh in L_TITRE.placeholders:
    if sh.placeholder_format.idx == 0:
        place(sh, 0.6, 1.25, 8.6, 1.5)
        style_ph(sh, 40, True, "bg1")
    else:
        place(sh, 0.6, 0.6, 8.6, 0.4)
        style_ph(sh, 16, False, "bg2")


# ---------- outils ----------
def texte(sl, x, y, w, h, paras, taille=16, couleur=ENCRE, gras=False, ancre=MSO_ANCHOR.TOP, align=None, apres=6, nom=None):
    tb = sl.shapes.add_textbox(*(Inches(v) for v in (x, y, w, h)))
    if nom:
        tb.name = nom
    remplir(tb.text_frame, paras, taille, couleur, gras, ancre, align, apres)
    return tb


def remplir(tf, paras, taille, couleur, gras=False, ancre=MSO_ANCHOR.TOP, align=None, apres=6):
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = ancre
    paras = [paras] if isinstance(paras, str) else paras
    for i, p in enumerate(paras):
        para = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        if align:
            para.alignment = align
        if i < len(paras) - 1:
            para.space_after = Pt(apres)
        for morceau in ([p] if isinstance(p, (str, tuple)) else p):
            t, opt = (morceau, {}) if isinstance(morceau, str) else morceau
            r = para.add_run()
            r.text = typo(t)
            r.font.size = Pt(opt.get("s", taille))
            r.font.bold = opt.get("b", gras)
            r.font.color.theme_color = opt.get("c", couleur)
            r._r.get_or_add_rPr().set("lang", "fr-FR")


def sans_ombre(s):
    s.shadow.inherit = False
    s._element.find(qn("p:style")).find(qn("a:effectRef")).set("idx", "0")


def forme(sl, genre, x, y, w, h, fond, nom=None):
    s = sl.shapes.add_shape(genre, *(Inches(v) for v in (x, y, w, h)))
    s.fill.solid()
    s.fill.fore_color.theme_color = fond
    s.line.fill.background()
    sans_ombre(s)
    if nom:
        s.name = nom
    return s


def carte_chiffre(sl, x, y, w, h, chiffre, libelle, couleur=FONCE, taille=32):
    c = forme(sl, MSO_SHAPE.ROUNDED_RECTANGLE, x, y, w, h, CLAIR, f"Fond {chiffre}")
    c.adjustments[0] = 0.06
    texte(sl, x + 0.25, y + 0.15, w - 0.5, h - 0.3,
          [(chiffre, {"s": taille, "b": True, "c": couleur}), libelle], 15, ancre=MSO_ANCHOR.MIDDLE, apres=2)


def motif(fill, couleur=ORANGE):
    fill.patterned()
    fill.pattern = MSO_PATTERN.WIDE_UPWARD_DIAGONAL
    fill.fore_color.theme_color = couleur
    fill.back_color.theme_color = couleur
    fill.back_color.brightness = 0.75


def diapo(layout, titre, source, notes):
    sl = prs.slides.add_slide(layout)
    sl.shapes.title.text = typo(titre)
    if source:
        sl.placeholders[13].text = typo("Source : " + source)
    sl.notes_slide.notes_text_frame.text = typo(notes)
    return sl


def barres(sl, x, y, w, h, cats, series, couleurs, titre, fmt='0" %"', horiz=True, mini=0, maxi=None, ecart=55, legende=None, alt="", taille=14):
    d = CategoryChartData()
    d.categories = [typo(c) for c in cats]
    for nom, vals in series:
        d.add_series(typo(nom), vals)
    gf = sl.shapes.add_chart(XL_CHART_TYPE.BAR_CLUSTERED if horiz else XL_CHART_TYPE.COLUMN_CLUSTERED,
                             *(Inches(v) for v in (x, y, w, h)), d)
    gf.name = titre
    gf._element.nvGraphicFramePr.cNvPr.set("descr", alt or titre)
    ch = gf.chart
    ch.font.size = Pt(taille)
    ch.font.color.theme_color = ENCRE
    ch.has_title = True
    remplir(ch.chart_title.text_frame, titre, 15, ENCRE, True)
    ch.chart_title.include_in_layout = False
    legende = len(series) > 1 if legende is None else legende
    ch.has_legend = legende
    if legende:
        ch.legend.position = XL_LEGEND_POSITION.BOTTOM
        ch.legend.include_in_layout = False
        ch.legend.font.size = Pt(taille)
    va, ca = ch.value_axis, ch.category_axis
    va.visible = False
    va.has_major_gridlines = False
    va.minimum_scale = mini
    if maxi:
        va.maximum_scale = maxi
    ca.format.line.color.theme_color = GRIS
    ca.major_tick_mark = XL_TICK_MARK.NONE
    ca.tick_label_position = XL_TICK_LABEL_POSITION.LOW
    ca.reverse_order = horiz
    pl = ch.plots[0]
    pl.gap_width, pl.overlap = ecart, -8 if len(series) > 1 else 0
    pl.has_data_labels = True
    dl = pl.data_labels
    dl.number_format, dl.number_format_is_linked = fmt, False
    dl.position = XL_LABEL_POSITION.OUTSIDE_END
    dl.show_value = True
    dl.font.size = Pt(taille)
    dl.font.color.theme_color = ENCRE
    for s, col in zip(pl.series, couleurs):
        s.format.fill.solid()
        s.format.fill.fore_color.theme_color = col
        s.invert_if_negative = False
    return ch


KX = math.cos(math.radians(8.6))


def carte(sl, x, y, h, couleur_de, trait=BLANC, contour=ENCRE2, nom="Carte des 396 cantons", alt=""):
    """Carte en formes PowerPoint modifiables, une par canton."""
    pts = [p for f in GEO for p in f["geometry"]["coordinates"][0]]
    x0, x1 = min(p[0] for p in pts), max(p[0] for p in pts)
    y0, y1 = min(p[1] for p in pts), max(p[1] for p in pts)
    k = h / (y1 - y0)
    proj = lambda p: (round(Inches(x + (p[0] - x0) * KX * k)), round(Inches(y + (y1 - p[1]) * k)))  # noqa: E731
    g = sl.shapes.add_group_shape()
    g.name = nom
    g._element.nvGrpSpPr.cNvPr.set("descr", alt)

    def poly(anneau, n):
        q = [proj(p) for p in anneau]
        b = g.shapes.build_freeform(*q[0], scale=1.0)
        b.add_line_segments(q[1:], close=True)
        s = b.convert_to_shape()
        s.name = n
        sans_ombre(s)
        return s

    emprise = lambda f: -(max(p[1] for p in f["geometry"]["coordinates"][0]) - min(p[1] for p in f["geometry"]["coordinates"][0]))  # noqa: E731
    for f in sorted(GEO, key=emprise):
        s = poly(f["geometry"]["coordinates"][0], f["properties"]["canton"])
        genre, col = couleur_de(f["properties"])
        if genre == "motif":
            motif(s.fill)
        else:
            s.fill.solid()
            s.fill.fore_color.theme_color = col
        s.line.width = Pt(0.35)
        s.line.color.theme_color = trait
    if contour:
        for f in REG_GEO:
            gm = f["geometry"]
            for pol in ([gm["coordinates"]] if gm["type"] == "Polygon" else gm["coordinates"]):
                s = poly(pol[0], "Limite " + f["properties"]["region"])
                s.fill.background()
                s.line.width = Pt(1)
                s.line.color.theme_color = contour
    centres = {}
    for f in REG_GEO:
        gm = f["geometry"]
        ys = [p[1] for pol in ([gm["coordinates"]] if gm["type"] == "Polygon" else gm["coordinates"]) for p in pol[0]]
        centres[f["properties"]["region"]] = y + (y1 - (min(ys) + max(ys)) / 2) * k
    return x + (x1 - x0) * KX * k, centres


def tableau(sl, x, y, largeurs, hauteurs, lignes_, taille=14, nom="Tableau"):
    gf = sl.shapes.add_table(len(lignes_), len(largeurs), Inches(x), Inches(y), Inches(sum(largeurs)), Inches(sum(hauteurs)))
    gf.name = nom
    t = gf.table
    t._tbl.tblPr.find(qn("a:tableStyleId")).text = "{2D5ABB26-0587-4C30-8999-92F81FD0307C}"  # sans style
    t.horz_banding = False
    for i, l in enumerate(largeurs):
        t.columns[i].width = Inches(l)
    for r, (ligne, hau) in enumerate(zip(lignes_, hauteurs)):
        t.rows[r].height = Inches(hau)
        for c, val in enumerate(ligne):
            cel = t.cell(r, c)
            cel.fill.solid()
            cel.fill.fore_color.theme_color = FONCE if r == 0 else (CLAIR if r % 2 == 0 else BLANC)
            remplir(cel.text_frame, val, taille, BLANC if r == 0 else ENCRE, r == 0 or c == 0)
            cel.vertical_anchor = MSO_ANCHOR.MIDDLE
            cel.margin_left = cel.margin_right = Inches(0.12)
            cel.margin_top = cel.margin_bottom = Inches(0.04)
    return t


GEOPORTAIL = "Géoportail national (enquête PRISE 2021/2022)"

# ---------- 1. Question et réponse ----------
sl = diapo(L_TITRE, "Où étendre d'abord le réseau et les services numériques au Togo ?", None,
           "La question du défi : qui est mal desservi, et où commencer ? "
           f"Le réseau mobile couvre officiellement {pct(N['couverture_mobile_ponderee_pct'], 2)} des habitants. "
           f"Les {len(zb)} zones blanches sont les cantons d'au moins {ent(10000)} habitants où moins de 50 % des habitants sont couverts. "
           f"Sur ces {len(zb)} cantons, {N['zones_blanches_a_verifier_n']} affichent 0 % : ce chiffre peut être une valeur non renseignée. "
           "Les données d'infrastructure datent de 2021/2022.")
sl.placeholders[1].text = "Atlas du numérique du Togo · Data challenge Économie numérique · Défi 1"
texte(sl, 0.6, 2.95, 8.4, 1.7,
      [f"Dans {len(zb)} cantons peuplés où le réseau mobile officiel couvre moins de la moitié des habitants. "
       "Dix-neuf d'entre eux affichent 0 % : à vérifier sur le terrain. Pour les services, commencer par des points mobile money sur les marchés mal desservis."], 22, BLANC, nom="Réponse courte")
for i, (ch, lib) in enumerate([
        (pct(N["couverture_mobile_ponderee_pct"], 2), "des habitants couverts par le réseau mobile"),
        (str(len(zb)), f"zones blanches, où vivent {ent(N['zones_blanches_pop'])} habitants"),
        (str(N["zones_blanches_a_verifier_n"]), "de ces zones à 0 % officiel, à vérifier")]):
    texte(sl, 0.6 + i * 2.9, 4.8, 2.6, 1.6, [(ch, {"s": 40, "b": True}), lib], 16, BLANC, apres=2, nom=f"Chiffre {i + 1}")
texte(sl, 0.6, 6.92, 8.4, 0.3, f"Source : {GEOPORTAIL} ; population RGPH-5 2022", 11, CLAIR, ancre=MSO_ANCHOR.BOTTOM, nom="Source")
carte(sl, 9.95, 0.5, 6.5, lambda p: ("plein", OR) if p["zone_blanche"] else ("plein", VERT), trait=FONCE, contour=None,
      alt=f"Carte du Togo : les {len(zb)} zones blanches sont en jaune.")

# ---------- 2. Situation nationale ----------
sl = diapo(L_SEUL, "Neuf habitants sur dix vivent près d'un service numérique, mais le réseau mobile officiel décroche en Centrale",
           f"{GEOPORTAIL} ; WorldPop 2020 recalé sur le RGPH-5 2022. Pourcentages arrondis dans le graphique.",
           "Deux mesures différentes, à ne pas confondre. Le réseau mobile est la mesure officielle : la part des habitants couverts. "
           "Être près d'un service veut dire vivre à moins de 15 km d'une agence, de 25 km d'un centre de données ou de 3 km d'un point mobile money. "
           f"En Centrale, la couverture officielle est de {pct(reg['Centrale']['couverture_mobile_ponderee_pct'], 2)}. "
           f"Mais {ent(centrale_sans_zero)} des {ent(centrale_sans)} habitants comptés sans réseau vivent dans des cantons à 0 %, peut-être non renseignés. "
           "Dans les Plateaux, l'ordre s'inverse : le réseau est plus présent que les services.")
barres(sl, 0.45, 1.75, 7.35, 5.0, ordre_reg,
       [("Couverts par le réseau mobile", [reg[r]["couverture_mobile_ponderee_pct"] for r in ordre_reg]),
        ("Près d'un service numérique", [reg[r]["couverture_combinee_pct"] for r in ordre_reg])],
       [VERT, VIOLET], "Part des habitants, par région", maxi=112,
       alt="Barres par région : part des habitants couverts par le réseau mobile et part des habitants près d'un service numérique.")
carte_chiffre(sl, 8.2, 1.8, 4.53, 1.4, pct(N["couverture_mobile_ponderee_pct"], 2), "des habitants couverts par le réseau mobile (mesure officielle)", VERT)
carte_chiffre(sl, 8.2, 3.45, 4.53, 1.4, pct(N["couverture_combinee_pct"], 2), "près d'une agence, d'un centre de données ou d'un point mobile money (estimation)", VIOLET)
texte(sl, 8.2, 5.15, 4.53, 1.5, [[("Prudence en Centrale : ", {"b": True}),
      f"{pct(100 * centrale_sans_zero / centrale_sans, 0)} des habitants comptés sans réseau y vivent dans des cantons à 0 % officiel, à vérifier."]], 16)

# ---------- 3. Zones blanches ----------
X_CARTE, H_CARTE = 9.75, 6.6
sl = diapo(L_CARTE, f"{len(zb)} cantons peuplés sont des zones blanches ; la moitié reste à vérifier sur le terrain",
           f"{GEOPORTAIL} ; population estimée par canton (WorldPop, RGPH-5).",
           f"Zone blanche : canton d'au moins {ent(10000)} habitants où moins de 50 % des habitants sont couverts. "
           f"{ent(N['zones_blanches_pop'])} habitants y vivent ; tous ne sont pas sans réseau. "
           f"Au total, {len(zeros)} cantons affichent 0 %, et {len(zeros_mm)} d'entre eux ont pourtant des points mobile money : ces zéros sont peut-être des valeurs non renseignées. "
           f"Les petits cantons ont moins de {ent(10000)} habitants : ils sont signalés à part. "
           f"{N['ecoles_zone_blanche']} écoles primaires se trouvent dans une zone blanche.")
droite, centres = carte(
    sl, X_CARTE, 0.45, H_CARTE,
    lambda p: ("motif", None) if p["zone_blanche_a_verifier"] else ("plein", ORANGE) if p["zone_blanche"]
    else ("plein", OR) if p["petit_canton_peu_couvert"] else ("plein", CLAIR), trait=GRIS,
    alt=f"Carte des 396 cantons : {len(zb)} zones blanches, dont {N['zones_blanches_a_verifier_n']} à 0 % officiel, et {N['petits_cantons_peu_couverts_n']} petits cantons peu couverts.")
for r, yc in centres.items():
    texte(sl, droite + 0.1 if r != "Maritime" else droite + 0.1, yc - 0.15, 12.95 - droite, 0.3, r, 12, ENCRE2, True, nom="Région " + r)
for i, (style, n, lib, pop) in enumerate([
        ("plein", len(zb_confirmees), "zones blanches avec une couverture mesurée, sous 50 %", sum(c["population"] for c in zb_confirmees)),
        ("motif", N["zones_blanches_a_verifier_n"], "zones blanches à 0 % officiel : à vérifier, valeur peut-être non renseignée", N["zones_blanches_a_verifier_pop"]),
        ("or", N["petits_cantons_peu_couverts_n"], f"petits cantons peu couverts, de moins de {ent(10000)} habitants", N["petits_cantons_peu_couverts_pop"])]):
    y = 1.95 + i * 1.35
    s = forme(sl, MSO_SHAPE.RECTANGLE, 0.6, y + 0.08, 0.7, 0.7, OR if style == "or" else ORANGE, "Légende")
    if style == "motif":
        motif(s.fill)
        s.line.color.theme_color = ORANGE
    texte(sl, 1.6, y - 0.08, 1.0, 1.0, str(n), 44, FONCE, True, MSO_ANCHOR.MIDDLE, nom=f"Nombre {n}")
    texte(sl, 2.75, y - 0.08, 6.0, 1.0, [lib, (f"{ent(pop)} habitants y vivent", {"c": ENCRE2, "s": 15})], 17, ancre=MSO_ANCHOR.MIDDLE, apres=1)
texte(sl, 0.6, 6.0, 8.2, 0.65, [[("Pourquoi vérifier ? ", {"b": True}),
      f"{len(zeros_mm)} des {len(zeros)} cantons à 0 % du pays ont pourtant des points mobile money."]], 16)

# ---------- 4. Agences et centres de données ----------
ordre_pop = sorted(reg, key=lambda r: -reg[r]["population"])
sl = diapo(L_SEUL, "Les agences et les centres de données se concentrent en Maritime",
           f"{GEOPORTAIL} ; population RGPH-5 2022. Pourcentages arrondis dans le graphique.",
           f"Le pays compte {N['n_agences']} agences : {agences_op[0]} Togocom et {agences_op[1]} Moov. "
           f"La Maritime a {pct(part('Maritime', 'population', 'population'))} des habitants et {pct(part('Maritime', 'n_agences', 'n_agences'))} des agences. "
           f"Les Savanes ont {pct(part('Savanes', 'population', 'population'))} des habitants mais {pct(part('Savanes', 'n_agences', 'n_agences'))} des agences, soit {reg['Savanes']['n_agences']}. "
           "La couche CANAL+ est vide dans les données ouvertes : ses agences ne sont donc pas comptées. "
           "Les trois centres de données sont tous dans la préfecture du Golfe.")
barres(sl, 0.45, 1.75, 7.35, 5.0, ordre_pop,
       [("Part des habitants", [part(r, "population", "population") for r in ordre_pop]),
        ("Part des agences", [part(r, "n_agences", "n_agences") for r in ordre_pop])],
       [GRIS, VERT], "Habitants et agences télécoms, par région", horiz=False, maxi=64,
       alt="Colonnes par région : part des habitants et part des agences télécoms.")
carte_chiffre(sl, 8.2, 1.8, 4.53, 1.4, ent(N["cantons_sans_agence"]), f"cantons sur {len(CANTONS)} n'ont aucune agence télécom")
carte_chiffre(sl, 8.2, 3.45, 4.53, 1.4, str(N["n_datacenters"]), "centres de données, tous dans la préfecture du Golfe")
texte(sl, 8.2, 5.15, 4.53, 1.5, [[("À noter : ", {"b": True}),
      "les Savanes ont deux fois moins d'agences que leur poids en habitants. Les agences CANAL+ manquent dans les données ouvertes."]], 16)

# ---------- 5. Mobile money ----------
ops = [("Plusieurs opérateurs", "n_mm_multi"), ("Togocom seul", "n_mm_togocom"), ("Moov seul", "n_mm_moov"), ("Non renseigné", "n_mm_nsp")]
sl = diapo(L_SEUL, f"Le mobile money est très présent, mais 10{NB}% des cantons réunissent près de 70{NB}% des points",
           f"{GEOPORTAIL} ; population estimée par canton (WorldPop, RGPH-5). Pourcentages arrondis dans le graphique.",
           f"L'enquête compte {ent(N['n_mobile_money'])} points mobile money, soit un pour {ent(N['habitants_par_mm'])} habitants. "
           f"{pct(N['couverture_mm_1km_pct'])} des habitants vivent à moins de 1 km d'un point. "
           f"Les {len(mieux_dotes)} cantons qui ont le plus de points en réunissent {pct(N['top10_part_pct'])}. Ils abritent aussi {pct(pop_mieux)} des habitants : une partie de la concentration suit donc la population. "
           f"{ent(N['n_mm_multi'])} points servent plusieurs opérateurs. "
           f"{N['cantons_mono_operateur']} cantons n'ont qu'un seul opérateur identifié.")
ch = barres(sl, 0.45, 1.75, 6.6, 5.0, [o[0] for o in ops], [("Part des points", [100 * N[k] / N["n_mobile_money"] for _, k in ops])],
            [VERT], f"À qui servent les {ent(N['n_mobile_money'])} points mobile money ?", maxi=75, ecart=60,
            alt="Barres : répartition des points mobile money selon l'opérateur.")
p = ch.plots[0].series[0].points[3]
p.format.fill.solid()
p.format.fill.fore_color.theme_color = GRIS
for i, (ch_, lib) in enumerate([
        (pct(N["top10_part_pct"]), f"des points sont dans {len(mieux_dotes)} cantons, qui abritent {pct(pop_mieux)} des habitants"),
        (pct(N["couverture_mm_1km_pct"]), "des habitants vivent à moins de 1 km d'un point (estimation)"),
        (str(N["cantons_sans_mm"]), f"cantons n'ont aucun point ; {N['cantons_mono_operateur']} n'ont qu'un seul opérateur identifié")]):
    carte_chiffre(sl, 7.45, 1.8 + i * 1.65, 5.28, 1.4, ch_, lib)

# ---------- 6. Où agir ----------
sl = diapo(L_SEUL, "Dix cantons en tête des priorités, dont cinq à vérifier d'abord",
           "calcul du projet à partir du Géoportail (PRISE 2021/2022), de WorldPop et du RGPH-5. Valeurs arrondies dans les graphiques.",
           "Le score va de 0 à 100. Il additionne quatre termes, chacun rapporté à son maximum : habitants sans réseau (40), habitants loin d'un service (30), "
           "densité d'habitants loin d'un service (15), retard en points mobile money (15). "
           f"Attention : dans le score moyen, le retard en mobile money pèse {pct(ecart_mm['contribution_moyenne_pct'])}, bien plus que son poids de 15 %. "
           f"Nous avons testé {len(communs)} autres jeux de poids : de {min(communs)} à {max(communs)} des 20 premiers cantons restent dans les 20 premiers. "
           f"Sans le terme mobile money, {sans_mm_variante['top20_communs']} des 20 premiers restent, mais l'ordre d'ensemble change (corrélation des rangs {dec(sans_mm_variante['spearman'], 3)}). "
           "La tête est donc assez stable. Plus bas, l'ordre dépend beaucoup du retard en mobile money. "
           f"{top10[2]['canton']} n'est pas une zone blanche : {pct(top10[2]['couverture_mobile_pct'], 2)} de ses habitants sont couverts, mais {ent(top10[2]['population_non_couverte'])} vivent loin d'un service. "
           "Borgou et Mandouri sont dans la préfecture de Kpendjal, où la population estimée est à prendre avec prudence.")
verifier({c["canton"] for c in top10 if c["prefecture"] in {a["prefecture"] for a in alertes}} == {"Borgou", "Mandouri"}, "Borgou et Mandouri en préfecture d'alerte")
verifier(top10[2]["canton"] == "Morétan" and not top10[2]["zone_blanche"] and all(c["zone_blanche"] for c in top10 if c is not top10[2]),
         "Morétan est le seul des dix premiers hors zone blanche")
ch = barres(sl, 0.45, 1.75, 6.5, 4.45, [f"{c['canton']} ({c['region']})" for c in top10], [("Score", [c["score_priorite"] for c in top10])],
            [ORANGE], "Score de priorité, sur 100", fmt="0", maxi=85, ecart=40,
            alt="Barres : les dix cantons au score de priorité le plus élevé.")
for i, c in enumerate(top10):
    f = ch.plots[0].series[0].points[i].format
    if c["zone_blanche_a_verifier"]:
        motif(f.fill)
        f.line.color.theme_color = ORANGE
    elif not c["zone_blanche"]:
        f.fill.solid()
        f.fill.fore_color.theme_color = GRIS
for i, (st, lib, x) in enumerate([("m", "0 % officiel, à vérifier", 0.6), ("o", "Zone blanche mesurée", 3.0), ("g", "Hors zone blanche", 5.2)]):
    s = forme(sl, MSO_SHAPE.RECTANGLE, x, 6.36, 0.22, 0.22, GRIS if st == "g" else ORANGE, "Légende")
    if st == "m":
        motif(s.fill)
        s.line.color.theme_color = ORANGE
    texte(sl, x + 0.3, 6.32, 1.95, 0.3, lib, 13, ancre=MSO_ANCHOR.MIDDLE)
courts = {"sans_reseau": "Sans réseau mobile", "loin_service": "Loin d'un service", "densite": "Densité loin d'un service", "ecart_mm": "Retard mobile money"}
barres(sl, 7.2, 1.75, 5.65, 3.3, [courts[p["cle"]] for p in poids],
       [("Poids choisi", [p["poids_pct"] for p in poids]), ("Part réelle dans le score moyen", [p["contribution_moyenne_pct"] for p in poids])],
       [GRIS, VERT], "Ce qui pèse dans le score", maxi=66, ecart=45, taille=13,
       alt="Barres : poids choisi et part réelle de chacun des quatre termes du score.")
texte(sl, 7.4, 5.2, 5.33, 1.5, [
    [("La tête est assez stable : ", {"b": True}), f"{min(communs)} à {max(communs)} des 20 premiers cantons restent si l'on change les poids."],
    [("Le reste est fragile : ", {"b": True}), f"le retard en mobile money fait {pct(ecart_mm['contribution_moyenne_pct'])} du score moyen."]], 15)

# ---------- 7. Recommandations ----------
g25, g300 = courbe[25]["population_supplementaire"], C["optimisation"]["population_supplementaire"]
sl = diapo(L_SEUL, "Six actions : vérifier, étendre le réseau et rapprocher les services",
           f"{GEOPORTAIL} ; WorldPop 2020, RGPH-5 2022, Global Findex 2024 ; calculs du projet.",
           "L'ordre compte : si un 0 % officiel est faux, un pylône prévu là serait mal placé. "
           f"Les 25 premiers marchés mettraient environ {ent(round(g25, -2))} habitants de plus à moins de 1 km d'un point mobile money ; {C['optimisation']['k']} marchés, {ent(g300)}. "
           "C'est un calcul théorique de distance, pas une promesse d'usage. "
           "Le défi ne fournit aucun coût : nous ne donnons donc pas de budget. Le lieu du centre de données reste à choisir par une étude.")
tableau(sl, 0.6, 1.75, [3.75, 5.0, 3.38], [0.45] + [0.76] * 6, [
    ["Action", "Où et pourquoi", "Comment suivre"],
    ["1. Vérifier le réseau sur le terrain", f"{N['zones_blanches_a_verifier_n']} zones blanches à 0 % officiel ({ent(N['zones_blanches_a_verifier_pop'])} habitants)", f"Cantons vérifiés, sur {N['zones_blanches_a_verifier_n']}"],
    ["2. Étendre le réseau mobile", f"{len(zb_confirmees)} zones blanches déjà mesurées ({ent(sum(c['population_sans_reseau'] for c in zb_confirmees))} habitants sans réseau), puis celles confirmées", "Part des habitants couverts, par canton"],
    ["3. Ouvrir des points mobile money", f"25 marchés choisis par calcul : environ {ent(round(g25, -2))} habitants de plus à moins de 1 km", "Points ouverts et actifs, sur 25"],
    ["4. Aider les femmes à ouvrir un compte", f"{pct(togo_f['compte_mobile_femmes'])} des femmes ont un compte mobile money, contre {pct(togo_f['compte_mobile_hommes'])} des hommes", "Écart entre femmes et hommes, en points"],
    ["5. Compléter les données ouvertes", f"Agences CANAL+ et {len(q4['indicateurs_vides'])} indicateurs vides, surtout sur les écoles et la santé", "Couches et indicateurs encore vides"],
    ["6. Étudier un centre de données hors du Grand Lomé", f"Les {N['n_datacenters']} centres actuels sont dans une seule préfecture", "Étude rendue, puis centres en service"],
], 14, "Recommandations")

# ---------- 8. Comparaison ----------
tri_f = sorted(findex, key=lambda p: -p["compte_mobile_femmes"])
tri_b = sorted(bench, key=lambda p: -p["internet_users_pct"])
sl = diapo(L_SEUL, "Parmi six pays de la région, le Togo a le plus grand écart entre femmes et hommes pour le mobile money",
           "Banque mondiale, Global Findex 2024 et indicateurs du développement dans le monde (2024). Pourcentages arrondis dans les graphiques.",
           f"Au Togo, {pct(togo_f['compte_mobile_femmes'])} des femmes et {pct(togo_f['compte_mobile_hommes'])} des hommes ont un compte mobile money : {dec(ecarts_fh['TGO'])} points d'écart. "
           f"{pct(togo_f['agents_trop_loin'], 2)} des adultes citent des agents trop éloignés, la part la plus forte des six pays. "
           f"{pct(togo_b['internet_users_pct'], 2)} des habitants utilisent Internet, plus qu'au Bénin et au Burkina Faso. "
           f"Le Togo a {dec(togo_b['mobile_subs_p100'], 2)} abonnements mobiles pour 100 habitants, le niveau le plus bas des six ; une personne peut avoir plusieurs abonnements. "
           "Ces chiffres décrivent des écarts ; ils n'en donnent pas la cause.")
barres(sl, 0.45, 1.75, 6.9, 4.0, [p["pays"] for p in tri_f],
       [("Femmes", [p["compte_mobile_femmes"] for p in tri_f]), ("Hommes", [p["compte_mobile_hommes"] for p in tri_f])],
       [VIOLET, VERT], "Adultes ayant un compte mobile money", horiz=False, maxi=95, ecart=45, taille=13,
       alt="Colonnes par pays : part des femmes et des hommes ayant un compte mobile money.")
ch = barres(sl, 7.6, 1.75, 5.25, 4.0, [p["pays"] for p in tri_b], [("Utilisateurs d'Internet", [p["internet_users_pct"] for p in tri_b])],
            [GRIS], "Habitants utilisant Internet", maxi=84, ecart=45, taille=13, alt="Barres par pays : part des habitants utilisant Internet.")
pt = ch.plots[0].series[0].points[[p["iso"] for p in tri_b].index("TGO")]
pt.format.fill.solid()
pt.format.fill.fore_color.theme_color = VERT
for x, w, ch_, lib in [(0.6, 3.85, dec(ecarts_fh["TGO"]) + NB + "points", "d'écart au Togo, le plus fort des six pays"),
                       (4.74, 3.85, pct(togo_f["agents_trop_loin"]), "citent des agents trop loin, le plus fort des six"),
                       (8.88, 3.85, dec(togo_b["mobile_subs_p100"]), "abonnements pour 100 habitants, le plus bas des six")]:
    texte(sl, x, 5.88, w, 0.95, [(ch_, {"s": 24, "b": True, "c": FONCE}), lib], 14, apres=0)

# ---------- 9. Méthode ----------
al = sorted(alertes, key=lambda a: a["ecart_pct"])
sl = diapo(L_SEUL, "Des données officielles recoupées par canton, avec des limites à connaître",
           f"{GEOPORTAIL} ; WorldPop 2020 ; RGPH-5 2022 ; OCHA ; Banque mondiale 2024.",
           "La population par canton est une estimation : la carte WorldPop répartit les habitants, puis le total de chaque préfecture est ramené au recensement de 2022. "
           f"Dans {len(alertes)} préfectures, les deux sources diffèrent de plus de {C['quality']['Q2']['seuil_pct']} % ; l'écart le plus fort est à {al[0]['prefecture']} ({dec(al[0]['ecart_pct'], 2)} %). "
           "La couverture mobile est mesurée dans un rayon de 20 km : elle est sans doute plus flatteuse que l'usage réel. "
           f"Les points mobile money sont comptés tels quels, sans suppression de doublons ; {C['quality']['points_hors_polygones']['agents_mobile_money']} tombent hors des limites des cantons. "
           "Tout le calcul est refait par un programme reproductible.")
for i, (t, d_) in enumerate([("Réunir", "5 sources ouvertes"), ("Recouper", f"{len(CANTONS)} cantons, population recalée sur le recensement"),
                             ("Classer", "Score de priorité à 4 termes"), ("Contrôler", "Totaux, limites, valeurs vides")]):
    x = 0.6 + i * 3.11
    r = forme(sl, MSO_SHAPE.OVAL, x, 1.62, 0.55, 0.55, VERT, f"Étape {i + 1}")
    remplir(r.text_frame, str(i + 1), 18, BLANC, True, MSO_ANCHOR.MIDDLE, PP_ALIGN.CENTER)
    texte(sl, x + 0.7, 1.6, 2.2, 1.1, [(t, {"b": True, "s": 17, "c": FONCE}), d_], 14, apres=0)
verifier(len(C["meta"]["sources"]) == 5, "5 sources")
barres(sl, 0.45, 2.85, 5.6, 3.95, [a["prefecture"] for a in al], [("Écart", [a["ecart_pct"] for a in al])], [VERT],
       "Écart entre WorldPop et le recensement", fmt='+0" %";"−"0" %"', mini=-95, maxi=85, ecart=40, taille=13,
       alt="Barres : écart en pourcentage entre WorldPop et le recensement dans les sept préfectures en alerte.")
texte(sl, 6.6, 2.95, 6.13, 3.8, [
    [("Données de 2021/2022. ", {"b": True}), "Le réseau a pu changer depuis."],
    [("Un 0 % peut cacher une absence de réponse. ", {"b": True}), f"{len(zeros)} cantons affichent 0 %, dont {N['zones_blanches_a_verifier_n']} zones blanches."],
    [("Couverture sans doute surestimée. ", {"b": True}), "Elle est mesurée dans un rayon de 20 km."],
    [("Population par canton estimée. ", {"b": True}), f"Prudence dans les {len(alertes)} préfectures du graphique."],
    [("Données manquantes. ", {"b": True}), "Agences CANAL+, Internet et électricité dans les écoles, équipement des centres de santé."]], 16, apres=9, nom="Limites")

# ---------- 10. Suite ----------
sl = diapo(L_SEUL, "La suite : vérifier, agir, puis mesurer chaque année les mêmes indicateurs",
           f"{GEOPORTAIL} ; RGPH-5 2022 ; Global Findex 2024 ; calculs du projet.",
           "Les cinq indicateurs ont une valeur de départ, calculée avec les données actuelles. Les cibles restent à fixer par les décideurs, une fois la vérification de terrain faite. "
           "Le tableau de bord contient des scénarios pour 2030 : ce sont des hypothèses sans source, donc nous ne les présentons pas comme des prévisions. "
           "Le nombre de zones blanches peut baisser après la vérification sans qu'aucun pylône ait été construit : il faudra le dire clairement.")
etapes = [("Vérifier", f"Mesurer le réseau dans les {N['zones_blanches_a_verifier_n']} zones à 0 % officiel"),
          ("Décider", "Refaire le classement, puis fixer les cibles et chiffrer les coûts"),
          ("Agir", "Étendre le réseau et ouvrir les points mobile money"),
          ("Mesurer", "Mettre à jour les données une fois par an et publier les résultats")]
for i, (t, d_) in enumerate(etapes):
    y = 1.8 + i * 1.22
    if i < 3:
        forme(sl, MSO_SHAPE.RECTANGLE, 0.905, y + 0.6, 0.04, 0.67, GRIS, "Lien")
    r = forme(sl, MSO_SHAPE.OVAL, 0.6, y, 0.65, 0.65, VERT, f"Étape {i + 1}")
    remplir(r.text_frame, str(i + 1), 20, BLANC, True, MSO_ANCHOR.MIDDLE, PP_ALIGN.CENTER)
    texte(sl, 1.5, y - 0.02, 3.9, 1.1, [(t, {"b": True, "s": 18, "c": FONCE}), d_], 15, apres=1)
tableau(sl, 5.9, 1.8, [4.95, 1.88], [0.5] + [0.72] * 5, [
    ["Indicateur à suivre chaque année", "Départ"],
    ["Habitants couverts par le réseau mobile", pct(N["couverture_mobile_ponderee_pct"], 2)],
    ["Zones blanches (dont 0 % officiel à vérifier)", f"{len(zb)} (dont {N['zones_blanches_a_verifier_n']})"],
    ["Cantons sans aucun point mobile money", str(N["cantons_sans_mm"])],
    ["Habitants à moins de 1 km d'un point mobile money", pct(N["couverture_mm_1km_pct"])],
    ["Écart femmes-hommes, compte mobile money", dec(ecarts_fh["TGO"]) + NB + "points"]], 15, "Indicateurs de suivi")
texte(sl, 5.9, 6.12, 6.83, 0.6, "Les cibles restent à fixer par les décideurs, après la vérification de terrain.", 15, ENCRE2, nom="Cibles")

prs.save(ICI / "Rapport_Defi1.pptx")
print("OK :", ICI / "Rapport_Defi1.pptx", "·", len(prs.slides), "diapositives")
