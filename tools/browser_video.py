"""Caption actual browser recordings and verify the resulting MP4 with FFmpeg."""
from pathlib import Path
import re
import io
import base64
import time
import subprocess

from PIL import Image, ImageDraw, ImageFont
import imageio_ffmpeg

WIDTH, HEIGHT, UI_HEIGHT = 1440, 900, 790
PAPER = "#f4f6fc"
INK = "#151d38"
CAPTION_ACCENT = "#35467e"
BG = "#14204b"


def font(size, bold=False):
    candidates = ([r"C:\Windows\Fonts\segoeuib.ttf", "DejaVuSans-Bold.ttf"]
                  if bold else [r"C:\Windows\Fonts\segoeui.ttf", "DejaVuSans.ttf"])
    for candidate in candidates:
        try:
            return ImageFont.truetype(candidate,size)
        except OSError:
            continue
    return ImageFont.load_default(size=size)


def lines(draw, text, face, width):
    words=text.split(); result=[""]
    for word in words:
        proposed=(result[-1]+" "+word).strip()
        if result[-1] and draw.textlength(proposed,font=face)>width:
            result.append(word)
        else:
            result[-1]=proposed
    return result


class Capture:
    def __init__(self,context,page,tmp,prefix):
        self.cdp=context.new_cdp_session(page)
        self.cdp.on("Page.screencastFrame",self._frame)
        self.page=page
        self.tmp=tmp
        self.prefix=prefix
        self.scenes=[]
        self.active=False

    def _save(self,data):
        # Full-page evidence screenshots temporarily resize the compositor outside the video viewport.
        with Image.open(io.BytesIO(data)) as captured:
            if captured.size!=(WIDTH,UI_HEIGHT):
                return
        path=self.tmp/f"{self.prefix}-frame-{len(self.scenes)}-{len(self.frames):04d}.jpg"
        path.write_bytes(data)
        self.frames.append((path,time.monotonic()))

    def _frame(self,event):
        if self.active:
            self._save(base64.b64decode(event["data"]))
        self.cdp.send("Page.screencastFrameAck",{"sessionId":event["sessionId"]})

    def start(self,title,note):
        self.title=title
        self.note=note
        self.frames=[]
        self._save(self.page.screenshot(type="jpeg",quality=90))
        self.active=True
        self.cdp.send("Page.startScreencast",{"format":"jpeg","quality":90,"everyNthFrame":2,"maxWidth":WIDTH,"maxHeight":UI_HEIGHT})

    def finish(self):
        self.cdp.send("Page.stopScreencast")
        self.active=False
        self._save(self.page.screenshot(type="jpeg",quality=90))
        self.scenes.append((self.frames,self.title,self.note))


def export_video(scenes, destination, tmp, mode, stack_label=None):
    exe=imageio_ffmpeg.get_ffmpeg_exe()
    environment=(stack_label or "COMPELLIO  /  LOCAL TEST CHAIN") if mode=="live" else "REHEARSAL  /  SIMULATED PROOF"
    parts=[]
    def encode(args,index):
        part=tmp/f"scene-{index:02d}.mp4"
        subprocess.run([exe,"-hide_banner","-loglevel","error","-filter_complex_threads","2","-y",*args,
                        "-an","-c:v","libx264","-threads","2","-preset","veryfast","-crf","18",
                        "-r","25","-pix_fmt","yuv420p",str(part)],check=True)
        parts.append(part)

    def card(index, title, body, duration):
        img=Image.new("RGB",(WIDTH,HEIGHT),BG);draw=ImageDraw.Draw(img)
        draw.text((88,88),"CHAINLOGIC",font=font(33,True),fill="#c4d1ff")
        draw.text((88,149),environment,font=font(22),fill="#c4d1ff")
        y=246
        for line in lines(draw,title,font(68,True),1230):
            draw.text((84,y),line,font=font(68,True),fill=PAPER);y+=85
        y+=40
        for line in lines(draw,body,font(34),1210):
            draw.text((88,y),line,font=font(34),fill="#dfe6ff");y+=52
        draw.line((88,777,1352,777),fill="#546592",width=2)
        draw.text((88,800),"Enis Qetaj  /  Gramoz Shala",font=font(25),fill=PAPER)
        draw.text((1352,800),"BlockJump Kosovo  ·  Challenge 3",anchor="ra",font=font(25),fill=PAPER)
        path=tmp/f"title-{index}.png";img.save(path)
        encode(["-loop","1","-framerate","25","-i",str(path),"-t",str(duration)],index)

    card(0,"Which report did the NGO submit?",
         "An NGO sends a report for EUR 100. A second file has the same name but says EUR 900. Screen waits are shortened in this recording.",8)
    scene_seconds=14
    for index,(frames,title,note) in enumerate(scenes,1):
        banner=Image.new("RGB",(WIDTH,HEIGHT-UI_HEIGHT),PAPER);draw=ImageDraw.Draw(banner)
        draw.text((30,12),title,font=font(27,True),fill=INK)
        draw.text((WIDTH-28,15),environment,anchor="ra",font=font(16,True),fill=CAPTION_ACCENT)
        for n,line in enumerate(lines(draw,note,font(22),WIDTH-60)):
            draw.text((30,57+n*26),line,font=font(22),fill=INK)
        caption=tmp/f"caption-{index}.png";banner.save(caption)
        # Preserve the real interactions; hold the last observed frame to read the result.
        # Long waits are compressed for the 2-minute limit.
        duration=max(.04,frames[-1][1]-frames[0][1])
        active_seconds=min(duration,scene_seconds-3.5)
        scale=active_seconds/duration
        timing=[]
        for idx,(path,stamp) in enumerate(frames):
            frame_time=(frames[idx+1][1]-stamp)*scale if idx+1<len(frames) else scene_seconds-active_seconds
            timing.extend(["file '"+path.name+"'",f"duration {frame_time:.5f}"])
        timing.append("file '"+frames[-1][0].name+"'")
        source=tmp/f"frames-{index}.txt"
        source.write_text("\n".join(timing),encoding="utf-8")
        graph=("[0:v]fps=25,scale=1440:790,pad=1440:900:0:0[screen];"
               "[screen][1:v]overlay=0:790")
        encode(["-f","concat","-safe","1","-i",str(source),"-loop","1","-framerate","25","-i",str(caption),
                "-filter_complex",graph,"-t",str(scene_seconds)],index)

    if mode=="live":
        card(len(scenes)+1,"Next step: a measured pilot",
             "An NGO and its grant officer compare check time and accuracy with their current workflow. ChainLogic checks file integrity with the code and local proof. Expenses need separate validation.",11)
    else:
        card(len(scenes)+1,"Simulated workflow",
             "This rehearsal shows operator and auditor actions with simulated proof. A live Compellio and RPC run is needed for on-chain evidence.",11)
    sequence=tmp/"scenes.txt"
    sequence.write_text("".join("file '"+p.name+"'\n" for p in parts),encoding="utf-8")
    destination.parent.mkdir(parents=True,exist_ok=True)
    output=tmp/"verified.mp4"
    subprocess.run([exe,"-loglevel","error","-f","concat","-safe","1","-i",str(sequence),
                    "-c","copy","-movflags","+faststart",str(output)],check=True)
    decoded=subprocess.run([exe,"-hide_banner","-i",str(output),"-map","0:v","-f","null","-"],
                           check=True,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE,text=True)
    match=re.search(r"Duration: (\d+):(\d+):([\d.]+)",decoded.stderr)
    assert match and 60*int(match[2])+float(match[3]) <= 120 and int(match[1])==0
    # Sample the caption area late in every scene after any compositor size changes.
    for index in range(len(scenes)):
        sample=subprocess.check_output([exe,"-loglevel","error","-threads","1","-ss",str(8+scene_seconds*index+scene_seconds-2),
                                        "-i",str(output),"-frames:v","1","-vf","crop=8:8:1400:890",
                                        "-f","rawvideo","-pix_fmt","rgb24","-threads","1","-"])
        if len(sample)!=192 or min(sample[:3])<220:
            raise ValueError(f"Missing caption panel in scene {index+1}")

    import shutil
    shutil.copyfile(output,destination)
