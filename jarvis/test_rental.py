import unittest
from unittest.mock import patch, Mock

from catalog import recommend
from rental_agent import run_chat


def listing(title, price):
    return dict(title=title, price_per_day=price, deposit=1000,
                description="", city="Almaty")


class RentalTests(unittest.TestCase):
    rows = [listing("Canon A", 4000), listing("Canon B", 5000),
            listing("Canon C", 6100), listing("Guitar", 700)]

    def test_budget_before_ranking(self):
        choose = Mock(return_value=1)
        for query in ("Canon до 6000", "Canon under ₸6 000", "Canon 6000 теңгеге дейін"):
            result = recommend(query, self.rows, "kk", choose)
            self.assertEqual(len(choose.call_args.args[1]), 2)
            self.assertIn("Canon B", result.splitlines()[1])
            self.assertIn("кепілақы", result)
            self.assertNotIn("Canon C", result)

    def test_fallback(self):
        self.assertIn("Local search", recommend("Canon", self.rows, "en"))

    def test_empty(self):
        self.assertEqual(recommend("under 10", self.rows, "en"), "No matching rentals")

    @patch("rental_agent.listings", return_value=rows)
    @patch("rental_agent.pick", return_value=0)
    def test_tool_and_followup(self, rank, tool):
        result = run_chat("А до 4500?", "ru", [{"role": "user", "content": "Canon"}])
        tool.assert_called_once()
        rank.assert_called_once()
        self.assertIn("Canon A", result)
        self.assertNotIn("Guitar", result)

    @patch("rental_agent.listings")
    def test_greeting_without_catalog(self, tool):
        self.assertIn("Сәлем", run_chat("Сәлем!", "kk", []))
        tool.assert_not_called()
