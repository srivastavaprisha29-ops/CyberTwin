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


class SelectiveTests(unittest.TestCase):
    def test_abstention(self):
        from selective_media import decide,evaluate,indicators
        p=np.array([.1,.9,.51,.9])
        pred=decide(p,np.array([0,0,0,.8]),np.zeros(4),.5,.1,.3,2)
        np.testing.assert_array_equal(pred,[0,1,-1,-1])
        m=evaluate(pred,np.array([0,1,0,1]))
        self.assertEqual(m["coverage"],.5)
        self.assertEqual(m["selective_risk"],0)
        self.assertIsNone(evaluate(np.full(4,-1),np.array([0,1,0,1]))["selective_risk"])
        _,_,d=indicators(np.array([[1.,1.,1.]]),np.array([[.1,.1,.1],[.2,.2,.2]]))
        self.assertGreater(d[0],2)


class EvidenceAndCoverageTests(unittest.TestCase):
    def test_evidence(self):
        import hashlib
        import tempfile
        from scientific_gate import verify_evidence
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"evidence.json"
            p.write_bytes(b'{"scope":"synthetic"}')
            digest=hashlib.sha256(p.read_bytes()).hexdigest()
            self.assertEqual(verify_evidence(p,digest)["scope"],"synthetic")
            p.write_bytes(b'{}')
            with self.assertRaises(ValueError): verify_evidence(p,digest)
    def test_class_gap(self):
        from selective_media import evaluate
        m=evaluate(np.array([-1,-1,1,1]),np.array([0,0,1,1]))
        self.assertEqual(m["coverage_gap"],1.)
        self.assertEqual(m["abstained"],2)


class BalancedPolicyTests(unittest.TestCase):
    def test_constraints(self):
        from selective_media import evaluate,qualifies
        y=np.array([0,0,1,1])
        self.assertFalse(qualifies(evaluate(np.array([-1,-1,1,1]),y),.1,.5,.2,.3))
        self.assertTrue(qualifies(evaluate(np.array([0,-1,1,-1]),y),.1,.5,.2,.3))
        self.assertFalse(qualifies(evaluate(np.array([1,-1,1,-1]),y),.1,.5,.2,.3))
        self.assertFalse(qualifies(evaluate(np.full(4,-1),y),.1,.5,.2,.3))
