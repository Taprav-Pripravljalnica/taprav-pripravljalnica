"""Pretvori Mikrogramov izvoz »Prodaja po artiklih« (PDF ali XLS) v CSV za Admin → Prodaja po mesecih.

Uporaba:  py -m pip install pypdf xlrd
          py scripts/prodaja-v-csv.py izhod.csv 12.pdf 1.pdf ... 6.xls
Mesec se prebere iz glave poročila (»1.7.2026 4:00 - 1.8.2026 4:00« = 2026-07). Vsota vsake datoteke
se primerja z vrstico »Skupaj za skupino artiklov«; če se ne ujema, skripta javi NAPAKA.
Format CSV: ločilo ;, UTF-8, glava mesec;artikel;enota;kolicina;vrednost_brez_ddv, decimalna vejica.
"""
import csv
import re
import sys

sys.stdout.reconfigure(encoding="utf-8")
N = r"-?\d{1,3}(?:\.\d{3})*,\d{2}|-?\d+,\d{2}"
VRSTICA = re.compile(r"^\s*(" + N + r")\s?(.+?)\s+(" + N + r") €(\S+)\s+(" + N + r") € (" + N + r") €\s*$")
PROST = re.compile(r"^\s*(" + N + r")Hrana skupaj \(EUR\) (" + N + r") €")  # prost vnos v evrih, brez enote
GLAVA = re.compile(r"1\.(\d{1,2})\.(\d{4}) 4:00 - ")


def num(s):
    return float(str(s).replace(" €", "").replace(".", "").replace(",", "."))


def beri_pdf(pot):
    from pypdf import PdfReader
    vrstice = [l for p in PdfReader(pot).pages for l in p.extract_text().split("\n")]
    mesec = GLAVA.search(" ".join(vrstice[:12]))
    rows, skupaj = [], None
    for l in vrstice:
        if l.startswith("Skupaj za skupino artiklov:"):
            skupaj = num(re.findall("(" + N + ") €", l)[0])
        h = PROST.match(l)
        if h:
            rows.append(("Hrana skupaj (EUR)", "EUR", num(h.group(1)), num(h.group(2))))
            continue
        x = VRSTICA.match(l)
        if x:
            rows.append((x.group(2).strip(), x.group(4), num(x.group(1)), num(x.group(3))))
    return mesec, rows, skupaj


def beri_xls(pot):
    import xlrd
    s = xlrd.open_workbook(pot).sheet_by_index(0)
    mesec = next((m for i in range(12) for c in s.row_values(i) if (m := GLAVA.search(str(c)))), None)
    rows, skupaj = [], None
    for i in range(s.nrows):
        r = s.row_values(i)
        if r[2] == "Skupaj za skupino artiklov:":
            skupaj = num(r[21])
        elif r[1].startswith("Hrana skupaj"):  # ime in števila sta v dveh vrsticah
            n = s.row_values(i + 1)
            rows.append((r[1], "EUR", num(n[10]), num(n[23])))
        elif r[1] and r[1] != "Naziv" and r[10] != "":
            rows.append((r[1].strip(), r[19], num(r[10]), num(r[23])))
    return mesec, rows, skupaj


izhod, vhodi = sys.argv[1], sys.argv[2:]
vse = []
for pot in vhodi:
    mesec, rows, skupaj = (beri_xls if pot.lower().endswith(".xls") else beri_pdf)(pot)
    if not mesec:
        sys.exit(f"{pot}: ne najdem meseca v glavi poročila")
    m = f"{mesec.group(2)}-{int(mesec.group(1)):02d}"
    vsota = round(sum(r[3] for r in rows), 2)
    print(m, len(rows), "vrstic, vsota brez DDV", vsota, "OK" if skupaj is not None and abs(vsota - skupaj) < 0.05 else f"NAPAKA (datoteka {skupaj})")
    vse += [(m,) + r for r in rows]
with open(izhod, "w", encoding="utf-8-sig", newline="") as f:
    w = csv.writer(f, delimiter=";", lineterminator="\r\n")
    w.writerow(["mesec", "artikel", "enota", "kolicina", "vrednost_brez_ddv"])
    for m, a, e, q, v in vse:
        w.writerow([m, a, e, int(q) if q % 1 == 0 else f"{q:.2f}".replace(".", ","), f"{v:.2f}".replace(".", ",")])
