from django.db import migrations, models


def rename_events(apps, schema_editor):
    """The review action is now called "Return for changes", like its status. Entries already in
    Activity are renamed too, so old and new read the same."""
    apps.get_model("registrations", "RegistrationEvent").objects.filter(
        event_type="Request changes"
    ).update(event_type="Return for changes")


def restore_events(apps, schema_editor):
    apps.get_model("registrations", "RegistrationEvent").objects.filter(
        event_type="Return for changes"
    ).update(event_type="Request changes")


class Migration(migrations.Migration):
    dependencies = [
        ("registrations", "0048_more_portal_settings"),
    ]

    operations = [
        migrations.AlterField(
            model_name="registrationreviewdecision",
            name="decision",
            field=models.CharField(
                choices=[
                    ("start_review", "Start review"),
                    ("request_changes", "Return for changes"),
                    ("confirm_match", "Confirm eligible match"),
                    ("reject", "Reject"),
                ],
                max_length=30,
            ),
        ),
        migrations.RunPython(rename_events, restore_events),
    ]
