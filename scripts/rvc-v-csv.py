"""Pretvori tabelo RVC (xlsx) v dve CSV datoteki za Admin → Prodaja po mesecih → Uvoz RVC.

Uporaba:  py -m pip install openpyxl
          py scripts/rvc-v-csv.py "RVC.xlsx" rvc-normativi.csv rvc-cene.csv
Normativi: vir;izdelek;sestavina;kolicina;enota (količina na enoto izdelka, kot v listu).
Cene:      artikel;mera;dobavitelj;cena (list »Cene osnovne hrane«, cena brez DDV na mero).
Izpuščeno: testni listi (»TEST« v imenu) (podvojene različice), Gea, Omake, Dodatki, Sladice, Embalaža, Čistila;
vrstice z napako (#REF!, #N/A) ali brez številke; čas dela (ni predmet uvoza).
"""
import csv
import sys

import openpyxl

sys.stdout.reconfigure(encoding="utf-8")
IZPUSCENI = {"Gea", "Omake", "Dodatki", "Sladice", "Embalaža", "Čistila - inventura", "Cene osnovne hrane"}


def st(x):
    return f"{x:.6f}".rstrip("0").rstrip(".").replace(".", ",") if isinstance(x, float) and x % 1 else str(int(x)) if isinstance(x, (int, float)) else ""


def main(xlsx, izh_norm, izh_cene):
    wb = openpyxl.load_workbook(xlsx, data_only=True, read_only=True)
    norm, izpuscene, cene = [], [], []
    for ws in wb.worksheets:
        ime = ws.title.strip()
        if ime in IZPUSCENI or "test" in ime.lower():
            if ime != "Cene osnovne hrane":
                izpuscene.append(ime)
            continue
        izdelek, n = None, 0
        for r in ws.iter_rows(min_row=2, max_col=4, values_only=True):
            a, b, c, d = (list(r) + [None] * 4)[:4]
            if isinstance(a, str) and a.strip() and a.strip() != "Drive":
                izdelek = " ".join(a.split())
            elif a not in (None, "") and a != "Drive":
                continue
            if a == "Drive":
                izdelek = None
            if izdelek and isinstance(b, str) and b.strip() and isinstance(c, (int, float)) and c > 0 and isinstance(d, str) and d.strip():
                norm.append((ime, izdelek, " ".join(b.split()), st(float(c)), d.strip().lower()))
                n += 1
        print(f"{ime}: {n} vrstic")
    for r in wb["Cene osnovne hrane"].iter_rows(min_row=2, max_col=6, values_only=True):
        _, a, m, _, dob, c = (list(r) + [None] * 6)[:6]
        if isinstance(a, str) and a.strip() and isinstance(c, (int, float)) and c > 0 and isinstance(m, str):
            cene.append((" ".join(a.split()), m.strip().lower(), (dob or "").strip() if isinstance(dob, str) else "", st(float(c))))
    with open(izh_norm, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, delimiter=";", lineterminator="\r\n")
        w.writerow(["vir", "izdelek", "sestavina", "kolicina", "enota"])
        w.writerows(norm)
    with open(izh_cene, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, delimiter=";", lineterminator="\r\n")
        w.writerow(["artikel", "mera", "dobavitelj", "cena"])
        w.writerows(cene)
    print(f"Normativov: {len(norm)}, cen: {len(cene)}. Izpuščeni listi: {', '.join(izpuscene)}")


main(*sys.argv[1:4])
