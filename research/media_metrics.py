"""Binary clip metrics; calibration metrics assume probability-valued scores."""
import math
from collections import defaultdict

def metrics(rows, threshold, bins=10):
    if not 0 <= threshold <= 1 or not isinstance(bins, int) or bins < 1:
        raise ValueError("Invalid threshold or bin count")
    pairs = []
    for row in rows:
        label = row["label"].strip()
        score = float(row["score"])
        if label not in ("genuine", "manipulated") or not math.isfinite(score) or not 0 <= score <= 1:
            raise ValueError("Invalid label or score")
        pairs.append((score, int(label == "manipulated")))
    if not pairs:
        raise ValueError("Empty scores")
    n = len(pairs)
    pos = sum(y for _, y in pairs)
    neg = n - pos
    tp = sum(s >= threshold and y == 1 for s,y in pairs)
    fp = sum(s >= threshold and y == 0 for s,y in pairs)
    fn, tn = pos-tp, neg-fp
    def ratio(a,b):
        return a/b if b else None
    # Mann-Whitney rank statistic, with half credit for ties.
    groups = defaultdict(lambda: [0,0])
    for s,y in pairs:
        groups[s][y] += 1
    lower_neg = wins = 0
    for s in sorted(groups):
        g,p = groups[s]
        wins += p*(lower_neg + g/2)
        lower_neg += g
    buckets = defaultdict(list)
    for s,y in pairs:
        buckets[min(bins-1,int(s*bins))].append((s,y))
    ece = sum(abs(sum(s-y for s,y in bucket)) for bucket in buckets.values())/n
    f1_pos = ratio(2*tp,2*tp+fp+fn)
    f1_neg = ratio(2*tn,2*tn+fp+fn)
    return dict(n=n, auroc=ratio(wins,pos*neg), precision=ratio(tp,tp+fp),
                recall=ratio(tp,pos), specificity=ratio(tn,neg),
                macro_f1=(f1_pos+f1_neg)/2 if f1_pos is not None and f1_neg is not None and pos and neg else None,
                balanced_accuracy=(tp/pos+tn/neg)/2 if pos and neg else None,
                score_ece=ece, score_brier=sum((s-y)**2 for s,y in pairs)/n,
                ece_bins=bins, threshold=threshold)
