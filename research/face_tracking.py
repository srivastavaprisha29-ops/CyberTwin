"""Experimental single-face crop extraction; reject incomplete tracks."""
import argparse
import json
from pathlib import Path

def iou(a,b):
    x,y,w,h=a
    u,v,s,t=b
    intersection=max(0,min(x+w,u+s)-max(x,u))*max(0,min(y+h,v+t)-max(y,v))
    return intersection/(w*h+s*t-intersection)

def select(boxes, previous=None):
    boxes=[tuple(map(int,b)) for b in boxes if b[2]>0 and b[3]>0]
    if not boxes:
        return None
    if previous is None:
        return max(boxes,key=lambda b:b[2]*b[3]) if len(boxes)==1 else None
    matches=[b for b in boxes if iou(b,previous)>=.25]
    return matches[0] if len(matches)==1 else None

def bounds(box,width,height,margin=.25):
    x,y,w,h=box
    side=min(max(w,h)*(1+2*margin),width,height)
    side=max(1,int(side))
    x=max(0,min(width-side,int(x+w/2-side/2)))
    y=max(0,min(height-side,int(y+h/2-side/2)))
    return x,y,x+side,y+side

def main():
    import cv2
    import subprocess
    import hashlib
    import numpy as np
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("video",type=Path)
    p.add_argument("output",type=Path)
    p.add_argument("--size",type=int,default=299)
    a=p.parse_args()
    if not 32<=a.size<=512 or a.output.suffix!=".mkv" or a.output.exists():
        p.error("Require size 32..512 and new .mkv output")
    cascade=Path(cv2.data.haarcascades)/"haarcascade_frontalface_default.xml"
    detector=cv2.CascadeClassifier(str(cascade))
    if detector.empty():
        p.error("Detector unavailable")
    capture=cv2.VideoCapture(str(a.video))
    fps=capture.get(cv2.CAP_PROP_FPS)
    if not capture.isOpened() or not np.isfinite(fps) or fps<5:
        capture.release()
        p.error("Readable video at >=5 fps required")
    crops=[]; previous=None; sampled=0; index=0; next_time=0.
    try:
        while sampled<150:
            ok,frame=capture.read()
            if not ok: break
            timestamp=index/fps
            index+=1
            if timestamp+1e-9<next_time: continue
            next_time+=.2
            sampled+=1
            box=select(detector.detectMultiScale(cv2.cvtColor(frame,cv2.COLOR_BGR2GRAY),scaleFactor=1.1,minNeighbors=5,minSize=(32,32)),previous)
            if box is None:
                p.error(f"Inconclusive: missing or ambiguous track at sample {sampled}")
            previous=box
            x,y,u,v=bounds(box,frame.shape[1],frame.shape[0])
            crops.append(cv2.resize(frame[y:v,x:u],(a.size,a.size)).tobytes())
    finally:
        capture.release()
    if len(crops)<2:
        p.error("Inconclusive: too few frames")
    subprocess.run(["ffmpeg","-nostdin","-v","error","-n","-f","rawvideo","-pixel_format","bgr24","-video_size",f"{a.size}x{a.size}","-framerate","5","-i","pipe:0","-c:v","ffv1",str(a.output)],input=b"".join(crops),check=True,timeout=120)
    print(json.dumps(dict(sampled=sampled,accepted=len(crops),size=a.size,fps=5,detector_sha256=hashlib.sha256(cascade.read_bytes()).hexdigest(),opencv=cv2.__version__)))

if __name__=="__main__":
    main()
