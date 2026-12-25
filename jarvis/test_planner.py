import unittest
from unittest.mock import patch
from catalog import recommend


class Planner(unittest.TestCase):
    rows = [dict(id="ae300000-0000-4000-8000-000000000013", city="Алматы",
                 title="MacBook", description="", price_per_day=4800, deposit=9000)]

    def test_duration(self):
        self.assertIn("14400 ₸", recommend("Алматыда 3 күнге ноутбук бюджетім 15 000", self.rows, "kk"))
        self.assertNotIn("MacBook", recommend("ноутбук на 3 дня до 10000", self.rows, "ru"))
        self.assertIn("MacBook", recommend("laptop for 3 days under 5000 per day", self.rows, "en"))

    @patch("catalog.read_json")
    def test_calendar(self, read):
        read.return_value = dict(today="2026-12-01", busy=[{"start":"2026-12-20","end":"2026-12-21"}])
        self.assertNotIn("MacBook",recommend("2026-12-19 2026-12-21",self.rows,"en"))
        self.assertIn("&from=2026-12-18&to=2026-12-20",recommend("2026-12-18 2026-12-20",self.rows,"en"))
