import datetime as dt
import pathlib
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / "scripts"))
import archive_qt


class TestDailyArchive(unittest.TestCase):
    def setUp(self):
        self.day = dt.date(2026, 12, 20)
        self.html = """
        <html><script>2026.12.20 미가 3 : 1~12 fake</script>
        <div>2026.12.20 (일)</div><p>미가 3 : 1~12</p>
        <h3>정의를 버리고 이익을 따르는 지도자들</h3></html>
        """

    def test_parses_verified_date_passage_topic(self):
        result = archive_qt.parse_page(self.html, self.day)
        self.assertEqual(result["date"], "2026-12-20")
        self.assertEqual(result["passage"], "미가 3 : 1~12")
        self.assertEqual(result["topic"], "정의를 버리고 이익을 따르는 지도자들")
        self.assertNotIn("bible", result)

    def test_rejects_date_mismatch(self):
        with self.assertRaises(ValueError):
            archive_qt.parse_page(self.html, dt.date(2026, 12, 19))

    def test_rejects_missing_title(self):
        with self.assertRaises(ValueError):
            archive_qt.parse_page("<p>2026.12.20</p><p>미가 3 : 1~12</p>", self.day)

    def test_existing_archive_unchanged(self):
        with tempfile.TemporaryDirectory() as path:
            p = pathlib.Path(path) / "2026-12-20.json"
            p.write_text('{"date":"2026-12-20","passage":"미가 3 : 1~12","topic":"Saved","custom":"keep"}')
            with patch.object(archive_qt, "retrieve", side_effect=AssertionError("should skip")):
                self.assertFalse(archive_qt.archive_day(self.day, pathlib.Path(path), self.day))
            self.assertIn('"custom":"keep"', p.read_text())

    def test_future_rejected(self):
        with tempfile.TemporaryDirectory() as path:
            with self.assertRaises(ValueError):
                archive_qt.archive_day(self.day + dt.timedelta(days=1), pathlib.Path(path), self.day)


if __name__ == "__main__":
    unittest.main()
