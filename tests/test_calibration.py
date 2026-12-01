import sys
import unittest
from pathlib import Path
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"research"))
from calibrate_media import fit_maps,reliability
class CalibrationTests(unittest.TestCase):
    def test_maps(self):
        p=np.array([.1,.2,.4,.6,.8,.9]); y=np.array([0,0,1,0,1,1])
        maps,t=fit_maps(p,y)
        self.assertGreater(t,0)
        for fn in maps.values():
            v=fn(p)
            self.assertTrue(np.isfinite(v).all())
            self.assertTrue(((v>=0)&(v<=1)).all())
            self.assertEqual(sum(b["count"] for b in reliability(v,y)),len(y))
        with self.assertRaises(ValueError): fit_maps(p,np.zeros(6))
