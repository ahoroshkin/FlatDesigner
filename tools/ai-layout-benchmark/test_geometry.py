import unittest
from experiment import geometry

class GeometryTests(unittest.TestCase):
    def setUp(self):
        self.scene={"rooms":[{"id":"R1","points":[[0,0],[3000,0],[3000,1000],[1000,1000],[1000,3000],[0,3000]],"ceiling":2500}],
                    "catalog":[{"t":"bed2","w":500,"d":400,"h":400}]}
        self.item={"type":"bed2","room":"R1","w":500,"d":400,"h":400,"ang":0,"x":500,"y":500,"mount":0}

    def check(self,*items):
        return geometry("check",dict(scene=self.scene,plan={"items":items,"explanation":"test"}))["errors"]

    def test_interior(self):
        self.assertEqual(self.check(self.item),[])

    def test_concavity(self):
        self.assertIn([0,"outside"],self.check(dict(self.item,x=1500,y=1500)))

    def test_vertical_separation(self):
        self.assertEqual(self.check(self.item,dict(self.item,mount=1000)),[])
        self.assertTrue(self.check(self.item,self.item))

    def test_catalog_and_ceiling(self):
        errors=self.check(dict(self.item,w=505,mount=2400))
        self.assertIn([0,"catalog dimensions"],errors)
        self.assertIn([0,"height"],errors)

if __name__=="__main__":
    unittest.main()
