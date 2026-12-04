"""Build "Practice Guide - Three Parts" (.docx): one practice document in three parts.

Part 1 registers and prices one deal (the old Practice Sheet, steps 1 to 10). Part 2 is everything that
can happen before a win (the old More Cases, ordered so none of them touches a won project). Part 3 is the win
and what comes after it. The two older sheets are not changed or replaced: this is a new file, and it reuses
their wording from build_practice_sheet.py and build_practice_cases.py where the steps are the same.
"""

import os

from build_practice_cases import CASES
from build_practice_sheet import ADDRESS, STEPS, feedback_table
from doclib import MUTED, NAVY, TEXT_WIDTH, Doc, render

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(
    os.path.join(HERE, "..", "Portal User Guide 2026-11", "Practice Guide - Three Parts.docx")
)
TITLE = "Practice the DBGI Portal"
CASE_DEAL = "Case practice: printers and scanners"
FIRST_DEAL = "your first deal (from Part 1)"

PAIRS = [
    ["Pair", "Your company", "Other company", "Your pair's end-user"],
    ["1", "IT Avenue", "Lexmark", "City of Lucena Mayor's Office"],
    ["2", "Fast Max", "Pinoy Hub", "Quezon City Government"],
    ["3", "Techno Pro", "None Can Beat", "City Government of Davao"],
    ["4", "Northpoint Systems", "Bluewave Trading", "City Government of Iligan"],
    ["5", "Summit Office Solutions", "Harbor Tech Supply", "City Government of Dumaguete"],
    ["6", "IT Avenue", "Test Partner Co", "City Government of Baguio"],
]


def case(number):
    """The old More Cases entry with this number, as (title without its number, steps)."""
    for title, steps in CASES:
        if title.split(".")[0] == str(number):
            return title.split(". ", 1)[1], [list(step) for step in steps]
    raise KeyError(number)


def reword(steps, replacements):
    """Apply (old, new) text replacements to the 'what to do' column of a list of steps."""
    out = []
    for who, what, slides in steps:
        for old, new in replacements:
            what = what.replace(old, new)
        out.append((who, what, slides))
    return out


# ---- Part 1: the old Practice Sheet, up to the renewal (steps 1 to 10) ----
PART1 = [tuple(step) for step in STEPS[:10]]

# ---- Part 2: before the win, in the order that keeps every case away from a won project ----
PART2 = []
for number, replacements in [
    (1, []),
    (
        2,
        [
            (
                "The system recommendation may say it cannot choose between two projects, and that one of them is "
                "already **Won**. That is your pair's first project from the main "
                "sheet, so ignore it. Choose",
                "The system recommendation may say it cannot choose between two projects: your pair's end-user "
                "now has the first project and the case project. Ignore that. Choose",
            ),
            ("(the case project, not the Won one)", "(the case project)"),
            (
                "pick **" + CASE_DEAL + "**",
                "click the **Opportunity scope** box and pick **" + CASE_DEAL + "**",
            ),
        ],
    ),
    (3, []),
    (4, []),
    (
        5,
        [
            (
                "choose **Link to an existing opportunity**, pick your pair's project, type a reason,",
                "choose **Link to an existing opportunity**. The end-user is the same as in Part 1, so this deal "
                "belongs to your first project even though the product is different. Click the **Opportunity "
                "scope** box, pick **your first project from Part 1**, type a reason,",
            ),
            (
                "Under **Requested products**, click **Add to catalog** on that row.",
                "Nothing prices the presenter until DBGI adds it to the catalog. Look for the "
                "**Add product to catalog** mark in the deal list under **Needs action**, and for the red dot on "
                "the product row, under **Requested products**. Click **Add to catalog** on that row.",
            ),
        ],
    ),
    (6, []),
    (7, [("Open your deal from the first sheet.", "Open " + FIRST_DEAL + ".")]),
    (
        8,
        [
            (
                "Change the status again, to **Active**. This also undoes the Won from the first sheet, so the next "
                "case works.",
                "Change the status back to **Active**.",
            ),
        ],
    ),
    (
        9,
        [
            ("Open your deal from the first sheet and", "Open " + FIRST_DEAL + " and"),
            (
                "(for example: please send the notice of award)",
                "(for example: please say who won the project and how you were told)",
            ),
        ],
    ),
    (
        14,
        [
            (
                "choose **Link to an existing opportunity**, pick your pair's project, and click",
                "choose **Link to an existing opportunity**. It is the same end-user, so it belongs to your first "
                "project. Click the **Opportunity scope** box, pick **your first project from Part 1**, "
                "and click",
            ),
        ],
    ),
]:
    title, steps = case(number)
    PART2.append((title, reword(steps, replacements)))

# ---- Part 3: the win and what comes after ----
WIN = (
    "The win",
    [tuple(STEPS[10])],
)
REPEAT_TITLE, REPEAT_STEPS = case(10)
CANCEL_TITLE, CANCEL_STEPS = case(11)
REOPEN_TITLE, REOPEN_STEPS = case(12)
LATE_TITLE, LATE_STEPS = case(13)

CANCEL_STEPS = [
    (
        "DBGI",
        "Open **your pair's winning deal** (the first deal of **your company**). Under **Other companies' open "
        "deals**, the other company has three deals: its first deal, the presenter deal and the projector deal. "
        "Click **Cancel deal** on each, type a note from the call (for example: called them, they will not "
        "continue), and click **Cancel deal** in the box.",
        "34, 36",
    ),
    tuple(CANCEL_STEPS[2]),
]

DISQUALIFIED_TITLE = "The winner is disqualified"
DISQUALIFIED_STEPS = [
    (
        "DBGI",
        "Open **your pair's winning deal** (the first deal of **your company**) and click **Change project "
        "status**. Choose **Active**, type a reason (for example: the winner was disqualified), and click "
        "**Change status**. The project no longer says Won, and the **Issue certificates** mark is gone.",
        "34, 38",
    ),
    (
        "DBGI",
        "Still on that deal, click **Cancel deal**. Choose **The company was disqualified**, type a note, and "
        "click **Cancel deal** in the box.",
        "34",
    ),
    (
        "DBGI",
        "Open the **other company's first deal** (cancelled) and click **Reopen deal**. Type a reason (for "
        "example: the winner was disqualified) and click **Reopen deal**.",
        "34",
    ),
    (
        "Other company",
        "Open the deal. It is **Registered** again and no longer says another company won. Click **Report "
        "project outcome**, choose **Won**, attach any made-up PDF as the **Notice of Award**, and send it.",
        "35",
    ),
    (
        "DBGI",
        "Open the deal and click **Confirm Won**, then **Mark certificates issued**. The project now says "
        "**Awarded** to the other company.",
        "36",
    ),
    (
        "Your company",
        "Open your first deal. It says **Cancelled**, and DBGI's reason is under **Activity**. Only DBGI can "
        "reopen it.",
        "34",
    ),
]

PART3 = [
    WIN,
    (REPEAT_TITLE, reword(REPEAT_STEPS, [("Open your deal from the first sheet.", "Open " + FIRST_DEAL + ".")])),
    ("DBGI cancels the other company's deals after the win", CANCEL_STEPS),
    (
        REOPEN_TITLE,
        reword(REOPEN_STEPS, [("(for example: the winner was disqualified)", "(for example: cancelled by mistake)")]),
    ),
    (LATE_TITLE, LATE_STEPS),
    (DISQUALIFIED_TITLE, DISQUALIFIED_STEPS),
]

PARTS = [
    (
        "Part 1. Register and price",
        "You will learn how a deal is registered, reviewed, priced, approved by the owner and ranked, and how a "
        "second company fits in. About 45 minutes.",
        [(None, PART1)],
    ),
    (
        "Part 2. Things that happen before the win",
        "You will learn what DBGI can do while a project is still open: ask for changes, reject, merge, split, put "
        "on hold, and handle products that are not in the catalog. About 60 minutes. Case 1 makes the **case "
        "deal**, which cases 2 to 4 use.",
        PART2,
    ),
    (
        "Part 3. The win and after",
        "You will learn what happens when a company wins: the notice of award, certificates, repeat orders, "
        "cancelling the other companies' deals, what to do when a deal comes late, and what happens when the winner is disqualified. About 50 minutes.",
        PART3,
    ),
]


def steps_table(doc, tag, steps, keep_together):
    widths = [40, 74, TEXT_WIDTH - 40 - 74 - 56, 56]
    doc.start("Normal")
    doc.c("insert.table", {"rows": len(steps) + 1, "cols": 4, "style": "GridTable4AccentBlue"})
    doc.c("table.autofit", {"mode": "fixed"})
    for col, heading in enumerate(("Done", "Who", "What to do", "Slides")):
        if col:
            doc.c("text.tab")
        doc.c("table.columnWidth", {"width": widths[col]})
        if keep_together:
            doc.c("para.keepNext")
        doc.c("text.insert", {"text": heading})
    for number, (who, what, slides) in enumerate(steps, start=1):
        keep = keep_together and number < len(steps)
        cells = [
            lambda: doc.c(
                "developer.checkBox",
                {"title": f"{tag}, step {number} done", "tag": f"{tag}-step-{number}"},
            ),
            lambda: doc.c("text.insert", {"text": who}),
            lambda: doc.runs(what),
            lambda: doc.c("text.insert", {"text": slides}),
        ]
        for fill in cells:
            doc.c("text.tab")
            if keep:
                doc.c("para.keepNext")
            fill()
    doc.c("caret.docEnd")
    doc.after_table = True


def heading(doc, level, text, new_page):
    """A heading that starts a new page without a separate page-break paragraph (that can leave a blank page)."""
    doc.start("Heading1" if level == 1 else "Heading2")
    doc.c("para.keepNext")
    if new_page:
        doc.c("para.set", {"props": {"pageBreakBefore": True}})
    doc.c("text.insert", {"text": text})
    doc.c("text.newParagraph")


def stop_here(doc, part_no):
    """A one-row table with a real check box (a check box in a loose paragraph lands in the wrong place)."""
    doc.start("Normal")
    doc.c("insert.table", {"rows": 1, "cols": 2, "style": "TableGrid"})
    doc.c("table.autofit", {"mode": "fixed"})
    doc.c("table.columnWidth", {"width": 40})
    doc.c("developer.checkBox", {"title": f"Part {part_no} done", "tag": f"part-{part_no}-done"})
    doc.c("text.tab")
    doc.c("table.columnWidth", {"width": TEXT_WIDTH - 40})
    doc.c("format.set", {"props": {"bold": True, "color": NAVY}})
    doc.c("text.insert", {"text": f"Stop here. Part {part_no} is done."})
    doc.c("format.resetChar")
    doc.c("caret.docEnd")
    doc.after_table = True


def build(breaks=()):
    doc = Doc()
    doc.c("file.properties", {"title": TITLE})
    doc.start("Normal")
    doc.c("format.set", {"props": {"bold": True, "size": 24, "color": NAVY}})
    doc.c("text.insert", {"text": TITLE})
    doc.c("format.resetChar")
    doc.c("text.newParagraph")
    doc.start("Normal")
    doc.c("format.set", {"props": {"size": 12, "color": MUTED}})
    doc.c("text.insert", {"text": "Three parts, one story, with the slides beside you"})
    doc.c("format.resetChar")
    doc.c("text.newParagraph")
    doc.warn(
        "**This is a test copy.** Use made-up prices only. Do not upload real documents or use a real password here. "
        "Other people can see what you enter, and it may be deleted at any time."
    )
    doc.h1("How to sign in")
    doc.para(
        f"Open **{ADDRESS}**. You will see a list of accounts, not just the sign-in box in the slides. Find **your "
        "pair** at the top of the list. You play both companies in your pair, and DBGI too."
    )
    doc.table(PAIRS, [34, 100, 100, TEXT_WIDTH - 234])
    doc.para(
        "Click a card to sign in as that company. For DBGI, find **DBGI Practice** and click **Portal** or **Django "
        "admin**. For the owner, find **Owner Practice** and click **Portal**. If a password is asked for, it is "
        "**testpass123**. To change accounts, click **Log out**."
    )
    doc.good(
        "**Stay with your pair's end-user,** and open only its deals. That keeps your test apart from the others."
    )
    doc.h1("How this guide works")
    doc.bullets(
        [
            "**In this practice, every deal for your pair's end-user is part of one project** (your first project), "
            "even when the product differs. A real DBGI admin decides this from the end-user name and address and "
            "the match score, not from the product. The one exception is the **case project**, made in Part 2.",
            "**Do the three parts in order.** Part 1 makes the deals that Parts 2 and 3 use. Each part ends with a "
            "**Stop here** box, so you can finish a session there.",
            "Inside a part, do the steps in order. A case that starts a new deal says so.",
            "The project is **won only in Part 3**, so nothing before it touches a won project.",
            "Not here: changing a **list price** and **Apply current list prices** (slides 39 and 40). Every pair "
            "shares the catalog, so a price change would affect everyone.",
            "On this test copy, messages appear inside the portal, and a company whose account has a real email address "
            "also gets an email. Time-limit reminders run once a day.",
        ]
    )

    for index, (title, intro, groups) in enumerate(PARTS, start=1):
        heading(doc, 1, title, str(index) in breaks)
        doc.para(intro)
        for group_no, (group_title, steps) in enumerate(groups, start=1):
            tag = f"p{index}" if group_title is None else f"p{index}-c{group_no}"
            if group_title is not None:
                heading(
                    doc, 2, f"{index}.{group_no} {group_title}", f"{index}.{group_no}" in breaks
                )
            steps_table(doc, tag, steps, keep_together=group_title is not None)
        stop_here(doc, index)

    doc.h1("Tell us what you think")
    doc.para("Please fill this in, save the file, and send it back to the person who shared it.")
    feedback_table(doc)
    pages = doc.save(OUT)
    preview = os.path.join(HERE, "portal-slides", "guide2")
    os.makedirs(preview, exist_ok=True)
    for page in range(1, pages + 1):
        render(OUT, os.path.join(preview, f"guide3-{page}.png"), page=page, scale=1.0)
    count = sum(len(steps) for _, _, groups in PARTS for _, steps in groups)
    print(f"{count} steps in 3 parts, {pages} pages -> {OUT}")


if __name__ == "__main__":
    import sys

    # Page breaks that keep each heading with its table: a part number ("2") or a case ("2.6"). WordCraft does not
    # keep a heading with the table after it, so these were found by rendering the pages. Pass others to try.
    build(breaks=set(sys.argv[1:]) or {"1", "2", "2.3", "2.6", "2.10", "3.3", "3.6"})
