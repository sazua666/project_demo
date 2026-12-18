"""A public PCOS research dataset, summarised into group percentages and medians.

database/PCOS_data_without_infertility.csv and database/PCOS_infertility.csv describe the same 541
women seen at hospitals in Kerala, India; "PCOS (Y/N)" is the clinicians' finding. Only totals leave
this module: no rows, and nothing that compares a person with the data.
"""

import csv
from pathlib import Path
from statistics import median

# (column, label). "Cycle(R/I)" is 2 for regular and 4 for irregular; the other columns are 1 for yes.
SIGNS = (
    ("Cycle(R/I)", "Irregular cycles"),
    ("Weight gain(Y/N)", "Weight gain"),
    ("hair growth(Y/N)", "Unwanted hair growth"),
    ("Skin darkening (Y/N)", "Skin darkening"),
    ("Pimples(Y/N)", "Acne"),
    ("Hair loss(Y/N)", "Hair loss"),
)
REGULAR, IRREGULAR = "2", "4"


def read_rows(path: Path) -> list[dict]:
    """The file's rows, with the stray spaces in its headers and values removed."""
    with path.open(encoding="utf-8-sig", newline="") as file:
        return [{key.strip(): (value or "").strip() for key, value in row.items() if key and key.strip()}
                for row in csv.DictReader(file)]


def by_finding(rows: list[dict]) -> tuple[list[dict], list[dict]]:
    return [row for row in rows if row["PCOS (Y/N)"] == "1"], [row for row in rows if row["PCOS (Y/N)"] == "0"]


def percent(group: list[dict], column: str) -> int:
    if column == "Cycle(R/I)":
        group = [row for row in group if row[column] in (REGULAR, IRREGULAR)]
        return round(100 * sum(row[column] == IRREGULAR for row in group) / len(group))
    return round(100 * sum(row[column] == "1" for row in group) / len(group))


def median_of(group: list[dict], column: str) -> float:
    values = []
    for row in group:
        try:
            values.append(float(row[column]))
        except ValueError:
            continue  # a few cells are blank or mistyped
    return round(median(values), 1)


def summarise(signs_csv: Path, labs_csv: Path) -> dict:
    with_pcos, without_pcos = by_finding(read_rows(signs_csv))
    labs_with, labs_without = by_finding(read_rows(labs_csv))
    return {
        "women": len(with_pcos) + len(without_pcos),
        "with_pcos": len(with_pcos),
        "without_pcos": len(without_pcos),
        "signs": [{"label": label, "with_pcos": percent(with_pcos, column), "without_pcos": percent(without_pcos, column)}
                  for column, label in SIGNS],
        "amh_median": {"with_pcos": median_of(labs_with, "AMH(ng/mL)"), "without_pcos": median_of(labs_without, "AMH(ng/mL)")},
    }
