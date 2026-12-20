import unittest
from access import check_passages


class PassageTests(unittest.TestCase):
    room = [(0,0),(3000,0),(3000,2000),(0,2000)]
    barrier = [(1400,0),(1600,0),(1600,1500),(1400,1500)]

    def test_width_changes_connectivity(self):
        for width, status in [(400,"passed"),(600,"blocked")]:
            result=check_passages(self.room,[self.barrier],[(500,1000)],{"desk":(2500,1000)},width)
            self.assertEqual(result["checks"][0]["status"],status)

    def test_missing_approach_is_unknown(self):
        result=check_passages(self.room,[],[(500,1000)],{"desk":None})
        self.assertEqual(result["checks"][0]["status"],"unknown")

    def test_blocked_entry(self):
        result=check_passages(self.room,[self.barrier],[(1500,1000)],{"desk":(2500,1000)})
        self.assertTrue(result["entrance_blocked"])


if __name__ == "__main__":
    unittest.main()
