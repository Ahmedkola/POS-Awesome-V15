# -*- coding: utf-8 -*-
from __future__ import unicode_literals

try:
    import frappe
except ModuleNotFoundError:  # pragma: no cover - frappe may not be installed during setup
    frappe = None

__version__ = "15.37.0"


def console(*data):
    if frappe:
        frappe.publish_realtime("toconsole", data, user=frappe.session.user)


def check_app_permission():
    """Show the launcher to signed-in users who can access the POS page."""
    if not frappe or frappe.session.user == "Guest":
        return False
    if frappe.session.user == "Administrator":
        return True
    return bool(frappe.get_doc("Page", "posapp").is_permitted())
