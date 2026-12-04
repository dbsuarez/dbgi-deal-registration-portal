def registration_snapshot(registration):
    return {
        "end_user_name": registration.end_user_name,
        "end_user_address": registration.end_user_address,
        "project_title": registration.project_title,
        "bid_date": registration.bid_date.isoformat(),
        "delivery_date": registration.delivery_date.isoformat(),
        "contact_person": registration.contact_person,
        "contact_designation": registration.contact_designation,
        "contact_email": registration.contact_email,
        "contact_number": registration.contact_number,
        "evidence_description": registration.evidence_description,
        "evidence_url": registration.evidence_url,
        "evidence_sharing_confirmed": registration.evidence_sharing_confirmed,
        "status": registration.status,
        "project_status": registration.project_status,
        "price_status": registration.price_status,
        "version": registration.version,
        "competitor_items": [
            {
                "brand": item.brand,
                "item_name": item.item_name,
                "bid_price": str(item.bid_price),
                "remarks": item.remarks,
            }
            for item in registration.competitor_items.all()
        ],
        "items": [
            {
                "product": item.product.code if item.product_id else None,
                "non_catalog_name": item.non_catalog_name,
                "quantity": item.quantity,
                "requested_unit_price": str(item.requested_unit_price),
                "currency": item.currency,
                "list_unit_price_snapshot": str(item.list_unit_price_snapshot),
                "justification": item.justification,
            }
            for item in registration.items.select_related("product").all()
        ],
        "attachments": [
            {"name": item.original_name, "description": item.description}
            for item in registration.attachments.all()
        ],
    }


CHANGE_LABELS = {
    "end_user_name": "End-user",
    "end_user_address": "End-user address",
    "project_title": "Project title",
    "bid_date": "Bid date",
    "delivery_date": "Delivery date",
    "contact_person": "Contact person",
    "contact_designation": "Contact designation",
    "contact_email": "Contact email",
    "contact_number": "Contact number",
    "evidence_description": "Attachment description",
    "evidence_url": "Attachment link",
    "evidence_sharing_confirmed": "Attachment sharing confirmation",
    "status": "Registration status",
    "project_status": "Project status",
    "price_status": "Commercial status",
    "version": "Version",
}


def material_changes(before, after):
    """Labels of the changes that need DBGI review: anything that could affect matching, rank,
    eligibility, or pricing. Contact details, remarks, and justifications are administrative, and so
    are differences only in capitals, punctuation, or spacing."""
    from collections import Counter

    from .models import normalize_end_user_value as normalized

    labels = [
        CHANGE_LABELS[field]
        for field in ("project_title", "evidence_description")
        if normalized(before[field]) != normalized(after[field])
    ]
    labels += [
        CHANGE_LABELS[field]
        for field in ("bid_date", "delivery_date", "evidence_url")
        if before[field] != after[field]
    ]

    def competitors(snapshot):
        return Counter(
            (item["brand"], item["item_name"], item["bid_price"])
            for item in snapshot["competitor_items"]
        )

    def products(snapshot):
        return Counter(
            (
                item["product"],
                normalized(item["non_catalog_name"]),
                item["quantity"],
                item["requested_unit_price"],
            )
            for item in snapshot["items"]
        )

    if competitors(before) != competitors(after):
        labels.append("Competitor items")
    if products(before) != products(after):
        labels.append("Requested products")
    return labels


def registration_change_summary(before, after):
    lines = []
    for change in registration_change_details(before, after):
        label, previous, current = change["label"], change["previous"], change["current"]
        if previous == "Not there before":
            lines.append(f"{label}: added, {current}")
        elif current == "Removed":
            lines.append(f"{label}: removed (was {previous})")
        elif previous:
            lines.append(f"{label}: {previous} to {current}")
        else:
            lines.append(f"{label}: {current.lower()}")
    return lines


def registration_change_details(before, after):
    """What changed between two snapshots, one row per change, in words an administrator can use.

    Products, competitor items and attachments are listed one by one (for example a quantity going
    from 5 to 10) instead of just "Updated". The version number is bookkeeping and is left out.
    """
    if not before or not after:
        return []
    changes = []
    for field, label in CHANGE_LABELS.items():
        if field == "version":
            continue
        if before.get(field) != after.get(field):
            old_value = before.get(field)
            new_value = after.get(field)
            changes.append(
                {
                    "label": label,
                    "previous": _display_value(old_value, field),
                    "current": _display_value(new_value, field),
                }
            )
    changes += _collection_changes(
        "Requested product",
        before.get("items") or [],
        after.get("items") or [],
        key=lambda item: item.get("product") or item.get("non_catalog_name") or "Product",
        describe=_describe_product,
        fields=[
            ("quantity", "Quantity", str),
            ("requested_unit_price", "Price", _money),
            ("justification", "Reason", _text),
        ],
    )
    changes += _collection_changes(
        "Competitor item",
        before.get("competitor_items") or [],
        after.get("competitor_items") or [],
        key=lambda item: f"{item.get('brand', '')} {item.get('item_name', '')}".strip() or "Item",
        describe=_describe_competitor,
        fields=[("bid_price", "Bid price", _money), ("remarks", "Remarks", _text)],
    )
    changes += _collection_changes(
        "Attachment",
        before.get("attachments") or [],
        after.get("attachments") or [],
        key=lambda item: item.get("name") or "File",
        describe=lambda item: item.get("description") or "No description",
        fields=[("description", "Description", _text)],
    )
    return changes


def changed_labels(before, after):
    """Short names of what changed, for messages: one name per kind of change, without the status
    lines (those are the result of the change, not the cause)."""
    groups = {
        "Requested product": "Requested products",
        "Competitor item": "Competitor items",
        "Attachment": "Attachments",
    }
    labels = []
    for change in registration_change_details(before, after):
        label = change["label"]
        if label in {"Registration status", "Commercial status", "Project status"}:
            continue
        for prefix, group in groups.items():
            if label.startswith(prefix):
                label = group
                break
        if label not in labels:
            labels.append(label)
    return labels


def _money(value):
    from decimal import Decimal, InvalidOperation

    try:
        return f"{Decimal(str(value)):,.2f}"
    except (InvalidOperation, ValueError):
        return str(value)


def _describe_product(item):
    text = f"{item.get('quantity', '')} x {_money(item.get('requested_unit_price', ''))}"
    reason = item.get("justification")
    return f"{text}, reason: {reason}" if reason else text


def _describe_competitor(item):
    text = _money(item.get("bid_price", ""))
    remarks = item.get("remarks")
    return f"{text}, {remarks}" if remarks else text


def _text(value):
    return str(value) if value not in (None, "") else "None"


def _collection_changes(label, before_items, after_items, key, describe, fields):
    """Rows for items added, removed or changed. Items are matched by their key, in order. A
    changed item gets one row per field that changed (for example only its quantity), so the
    reader sees exactly what is different and nothing that stayed the same."""
    if before_items == after_items:
        return []
    pool = {}
    for item in before_items:
        pool.setdefault(key(item), []).append(item)
    rows, added = [], []
    for item in after_items:
        bucket = pool.get(key(item))
        if bucket:
            old = bucket.pop(0)
            for name, field_label, show in fields:
                if old.get(name) != item.get(name):
                    rows.append(
                        {
                            "label": f"{label} {key(item)}: {field_label}",
                            "previous": show(old.get(name)),
                            "current": show(item.get(name)),
                        }
                    )
        else:
            added.append(item)
    for item in added:
        rows.append(
            {
                "label": f"{label} {key(item)}",
                "previous": "Not there before",
                "current": describe(item),
            }
        )
    for bucket in pool.values():
        for old in bucket:
            rows.append(
                {"label": f"{label} {key(old)}", "previous": describe(old), "current": "Removed"}
            )
    if not rows:
        # Something differs that the words above do not show (for example the order): say so.
        rows.append({"label": f"{label}s", "previous": "", "current": "Updated"})
    return rows


def _display_value(value, field=None):
    if field == "status" and value:
        # Show the registration status by its current screen name
        from .models import Registration

        if value in Registration.Status.values:
            return Registration.Status(value).label.lower()
    if value in (None, ""):
        return "Not set"
    if isinstance(value, bool):
        return "Yes" if value else "No"
    return str(value).replace("_", " ")
