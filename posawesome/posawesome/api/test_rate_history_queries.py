"""Execute the history SQL against fixtures, including dates, returns and company scope."""

import importlib.util
import pathlib
import sqlite3
import sys
import types
import unittest

ROOT = pathlib.Path(__file__).parent


class AttrDict(dict):
    __getattr__ = dict.get


class TestInvoiceHistoryQuery(unittest.TestCase):
    def test_latest_submitted_nonreturn_sale_uses_posting_time_and_keeps_currency_uom(self):
        db = sqlite3.connect(":memory:")
        db.row_factory = sqlite3.Row
        db.executescript("""
            CREATE TABLE `tabSales Invoice` (
                name TEXT, customer TEXT, company TEXT, currency TEXT,
                docstatus INTEGER, is_return INTEGER, posting_date TEXT,
                posting_time TEXT, creation TEXT
            );
            CREATE TABLE `tabSales Invoice Item` (
                parent TEXT, item_code TEXT, rate REAL, uom TEXT, idx INTEGER
            );
        """)
        invoices = [
            ("OLDER", "Customer", "Co A", "OMR", 1, 0, "2026-12-08", "09:00:00", "2026-12-17"),
            ("LATEST", "Customer", "Co A", "USD", 1, 0, "2026-12-08", "15:00:00", "2026-12-08"),
            ("RETURN", "Customer", "Co A", "OMR", 1, 1, "2026-12-09", "16:00:00", "2026-12-09"),
            ("DRAFT", "Customer", "Co A", "OMR", 0, 0, "2026-12-10", "16:00:00", "2026-12-10"),
            ("OTHER", "Customer", "Co B", "EUR", 1, 0, "2026-12-11", "16:00:00", "2026-12-11"),
        ]
        db.executemany("INSERT INTO `tabSales Invoice` VALUES (?,?,?,?,?,?,?,?,?)", invoices)
        db.executemany(
            "INSERT INTO `tabSales Invoice Item` VALUES (?,?,?,?,?)",
            [(row[0], "ITEM", 24.9 if row[0] == "LATEST" else 99, "Pair", 1) for row in invoices],
        )
        stub = types.ModuleType("frappe")
        stub._ = lambda value: value
        stub.whitelist = lambda: lambda fn: fn
        stub.db = types.SimpleNamespace(
            sql=lambda query, params, **kwargs: [
                AttrDict(row) for row in db.execute(query.replace("%s", "?"), params).fetchall()
            ]
        )
        original = sys.modules.get("frappe")
        sys.modules["frappe"] = stub
        try:
            spec = importlib.util.spec_from_file_location(
                "rate_history_query_target", ROOT / "invoice_processing" / "data.py"
            )
            module = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(module)
            rows = module.get_last_invoice_rates("Customer", '["ITEM"]', company="Co A")
            self.assertEqual(len(rows), 1)
            self.assertEqual(rows[0]["invoice"], "LATEST")
            self.assertEqual(rows[0]["rate"], 24.9)
            self.assertEqual(rows[0]["currency"], "USD")
            self.assertEqual(rows[0]["uom"], "Pair")
        finally:
            if original is None:
                sys.modules.pop("frappe", None)
            else:
                sys.modules["frappe"] = original
            db.close()
