"""Build "Portal Settings to Confirm" (.docx): one page listing every rule value DBGI can change.

Written for DBGI's pricing and business development head. The values are the portal's defaults
(PortalSetting in registrations/models.py); update them here when a default changes.
"""

import os

from build_decisions_doc import OUT_DIR
from doclib import MUTED, NAVY, Doc, render

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(OUT_DIR, "Portal Settings to Confirm.docx")
TITLE = "Portal Settings to Confirm"

# Rule, standard value, correct; widths in points (A4 with narrow margins is 523 pt wide)
HEADER = ["Rule", "Now", "OK", "New value or note"]
WIDTHS = [292, 62, 30, 139]

GROUPS = [
    (
        "Prices",
        [
            ("Biggest discount an admin can approve (a bigger one goes to the owner)", "5%"),
            ("Days an approved price stays valid, if no date is typed", "90"),
            ("Days added by a price renewal", "30"),
            ("Partner reminder, days before a price ends", "14"),
            ("DBGI reminder, days before bidding, if a price is not decided", "7"),
            ("Admin dashboard lists prices ending within this many days", "30"),
        ],
    ),
    (
        "Time limits and repeat orders",
        [
            ("Days a deal can wait for DBGI to confirm it", "60"),
            ("Days a project can stay on hold", "60"),
            ("Partner reminder, days before either limit above", "7"),
            ("Days an accepted repeat order stays valid", "365"),
        ],
    ),
    (
        "Owner overview and Monday email",
        [
            ("Send the owner a summary email every Monday", "On"),
            ("Show bids coming in the next ... days", "14"),
            ("A deal is stuck after waiting for DBGI review more than ... days", "7"),
            ("A price is stuck after waiting for the owner more than ... days", "2"),
            ("A margin is thin when the price is less than ... above landed cost", "5%"),
            ("Show prices ending in the next ... days (deals still bidding)", "14"),
        ],
    ),
    (
        "Forms, ranking, and alerts",
        [
            ("Smallest order value (PHP) for a product we do not list (0 means none)", "1,000,000"),
            ("Partners must add at least one competitor item", "Off"),
            ("Partners must type a street address for a new end-user", "Off"),
            ("Show examples beside the end-user fields", "On"),
            ("DBGI sets the order of companies that registered at the same time", "Off"),
            ("Email DBGI when a partner asks to renew a price", "On"),
            ("Alert DBGI when files change on a registered deal", "On"),
        ],
    ),
]


def build():
    doc = Doc()
    doc.c("layout.margins", {"preset": "narrow"})
    doc.c("file.properties", {"title": TITLE})
    doc.c("styles.modify", {"style": "Normal", "chr": {"size": 10.5}, "para": {"spaceBefore": 3, "spaceAfter": 3}})
    doc.start("Normal")
    doc.c("format.set", {"props": {"bold": True, "size": 18, "color": NAVY}})
    doc.c("text.insert", {"text": TITLE})
    doc.c("format.resetChar")
    doc.c("text.newParagraph")
    doc.start("Normal")
    doc.c("para.set", {"props": {"spaceAfter": 6}})
    doc.runs(
        "These are the portal's standard values. For each rule, tick **OK** to keep it, or write "
        "the new value. All of them can be changed in the portal settings."
    )
    doc.c("text.newParagraph")

    rows = [("header", HEADER)]
    for group, rules in GROUPS:
        rows.append(("group", [group, "", "", ""]))
        rows += [("rule", [rule, value, "", ""]) for rule, value in rules]

    doc.start("Normal")
    doc.c("insert.table", {"rows": len(rows), "cols": len(HEADER), "style": "TableGrid"})
    doc.c("table.autofit", {"mode": "fixed"})
    number = 0
    for r, (kind, cells) in enumerate(rows):
        for col, cell in enumerate(cells):
            if r or col:
                doc.c("text.tab")
            if r == 0:
                doc.c("table.columnWidth", {"width": WIDTHS[col]})
            doc.c("para.alignRight" if col == 1 else "para.alignLeft")
            doc.c("format.resetChar")
            if kind == "rule" and col == 2:
                number += 1
                doc.c("developer.checkBox", {"title": f"Rule {number} OK", "tag": f"rule-{number}"})
            elif kind == "rule" and col == 3:
                doc.c(
                    "developer.plainText",
                    {"title": f"Rule {number} new value", "tag": f"rule-{number}-value"},
                )
            elif cell:
                if kind != "rule":
                    doc.c("format.set", {"props": {"bold": True, "color": NAVY}})
                doc.c("text.insert", {"text": cell})
    doc.c("caret.docEnd")
    doc.after_table = True

    doc.start("Normal")
    doc.c("format.set", {"props": {"color": MUTED}})
    doc.c(
        "text.insert",
        {
            "text": "A fixed rule, please confirm too: no price can go below a product's landed "
            "cost. Only the owner can approve one, after a warning."
        },
    )
    doc.c("format.resetChar")
    doc.c("text.newParagraph")
    doc.start("Normal")
    doc.c("para.set", {"props": {"spaceBefore": 14}})
    doc.c("text.insert", {"text": "Confirmed by: ______________________      Date: ______________"})

    os.makedirs(OUT_DIR, exist_ok=True)
    pages = doc.save(OUT, page_numbers=False)
    preview = os.path.join(HERE, "decision-pages")
    os.makedirs(preview, exist_ok=True)
    for page in range(1, pages + 1):
        render(OUT, os.path.join(preview, f"settings-{page:02d}.png"), page=page, scale=1.4)
    print(f"{number} rules, {pages} page(s) -> {OUT}")


if __name__ == "__main__":
    build()
