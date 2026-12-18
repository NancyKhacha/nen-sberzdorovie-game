"""Rebuild the selectable PDF sections, embedded Onest fonts and calendar QR.
Run with Python (Pillow + ReportLab) and the same Sharp setup as qa/export.cjs.
"""
from io import BytesIO
from pathlib import Path
import base64
import json
import subprocess

from reportlab.graphics.barcode import qrencoder
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas

root = Path(__file__).resolve().parents[1]
src = (root / "src/content.js").read_text(encoding="utf-8").strip()
content = json.loads(src.removeprefix("const CONTENT = ").removesuffix(";"))
items = [f for f in content["frames"] if f["kind"] == "question"]
finish = next(f for f in content["frames"] if f["kind"] == "finish")
tip = content["calendarTip"]
for name, weight in (("Onest", 400), ("OnestBold", 700)):
    pdfmetrics.registerFont(TTFont(name, str(root / f"qa/type/onest-{weight}.ttf")))

# Reuse the game's own logo artwork and separator.
def artwork(file, width):
    script = """const img=require('sharp')(process.argv[1], {density:480})
        .resize({width:Number(process.argv[2])});
        if(process.argv[1].endsWith('reply.svg'))img.flatten({background:'#ffffff'});
        img.png().toBuffer().then(data=>process.stdout.write(data))"""
    data = subprocess.check_output(["node", "-e", script, str(root / "assets" / file), str(width)])
    return ImageReader(BytesIO(data))

nen, sber = artwork("nen.svg", 320), artwork("sberhealth.svg", 900)
line = artwork("reply.svg", 1400)
couple = artwork("img/" + finish["image"], 540)
qr = qrencoder.QRCode(None, qrencoder.QRErrorCorrectLevel.M)
qr.addData(content["links"]["calendar"])
qr.make()
matrix = ["".join("1" if cell else "0" for cell in row) for row in qr.modules]
(root / "assets/calendar-qr.js").write_text("window.calendarQR=" + json.dumps(matrix) + ";\n")

W, H = A4
left = 34
ink, soft, violet, green = "#2A2141", "#544E60", "#8052CD", "#14382E"
out = BytesIO()
pdf = Canvas(out, pagesize=A4, pageCompression=1, invariant=True)
pieces = {}

def begin(key, height, width=W):
    pieces[key] = {"page":len(pieces), "h":height}
    pdf.setPageSize((width,height))

def text(x, y, s, size, bold=False, color=ink):
    pdf.setFillColor(HexColor(color))
    pdf.setFont("OnestBold" if bold else "Onest",size)
    pdf.drawString(x,y,s)

def wrap(s, width, size, bold=False):
    lines=[]
    current=""
    font="OnestBold" if bold else "Onest"
    for word in s.split():
        trial=(current+" "+word).strip()
        if current and pdfmetrics.stringWidth(trial,font,size)>width:
            lines.append(current)
            current=word
        else:
            current=trial
    lines.append(current)
    return lines

def img(pic,x,y,width):
    w,h=pic.getSize()
    pdf.drawImage(pic,x,y,width,width*h/w,mask="auto")

def rule(y):
    # Keep the speech notch undistorted at page width.
    pdf.drawImage(line,W-384,y,350,12,mask="auto")
    pdf.setStrokeColor(HexColor("#C2C8F3"))
    pdf.setLineWidth(1.5)
    pdf.line(left,y+10,W-382,y+10)

for f in content["frames"]:
    if f["kind"]!="list":
        continue
    begin(f["side"],118)
    pdf.setFillColor(HexColor(finish["bg"]))
    pdf.rect(0,0,W,118,stroke=0,fill=1)
    img(couple,W-157,0,118)
    img(nen,left,81,39)
    text(left+47,84,"×",13)
    img(sber,left+65,83,115)
    text(left,41,f["title"],27,True)
    text(left,18,"Готово",11,False,soft)
    pdf.showPage()

for key,title in content["groups"].items():
    begin(key,43)
    rule(31)
    text(left,10,title,17,True)
    pdf.showPage()

for q in items:
    tx=left+25
    title=wrap(q["task"],W-tx-left,13,True)
    lines=wrap(q["note"],W-tx-left,11.3)
    height=13+len(title)*16+len(lines)*14.4
    begin(str(q["number"]),height)
    baseline=height-14
    for s in title:
        text(tx,baseline,s,13,True)
        baseline-=16
    for s in lines:
        text(tx,baseline,s,11.3,False,soft)
        baseline-=14.4
    pdf.showPage()

for checked in (False,True):
    begin("checked" if checked else "unchecked",18,18)
    pdf.setLineWidth(1.3)
    pdf.setStrokeColor(HexColor(violet))
    pdf.setFillColor(HexColor(violet if checked else "#FFFFFF"))
    pdf.roundRect(2,2,14,14,3.8,stroke=1,fill=1)
    if checked:
        pdf.setStrokeColor(HexColor("#FFFFFF"))
        pdf.setLineWidth(1.6)
        pdf.setLineCap(1)
        pdf.setLineJoin(1)
        path=pdf.beginPath()
        path.moveTo(5.3,9.2)
        path.lineTo(8.1,6.6)
        path.lineTo(13.1,12)
        pdf.drawPath(path)
    pdf.showPage()

promo_lines=wrap(tip["body"],W-2*left-126,11)
promo_height=max(104,67+15*len(promo_lines))
begin("calendar",promo_height)
pdf.setFillColor(HexColor("#E2F6EC"))
pdf.roundRect(left,10,W-left*2,promo_height-11,9,stroke=0,fill=1)
text(left+14,promo_height-21,tip["title"],13.5,True,green)
for i,s in enumerate(promo_lines):
    text(left+14,promo_height-38-15*i,s,11,False,green)
text(left+14,22,tip["action"],11.4,True,green)
pdf.setStrokeColor(HexColor(green))
pdf.setLineWidth(.6)
pdf.line(left+14,20,left+14+pdfmetrics.stringWidth(tip["action"],"OnestBold",11.4),20)
side=75
unit=side/(len(matrix)+8)
xbase,ybase=W-left-side-12,(promo_height+9-side)/2
pdf.setFillColor(HexColor("#FFFFFF"))
pdf.rect(xbase,ybase,side,side,stroke=0,fill=1)
pdf.setFillColor(HexColor(ink))
for y,row in enumerate(matrix):
    for x,bit in enumerate(row):
        if bit=="1":
            pdf.rect(xbase+(4+x)*unit,ybase+side-(5+y)*unit,unit+.05,unit+.05,stroke=0,fill=1)
pdf.showPage()

begin("footer",36)
text(left,18,"20 дел на двоих",10.7,True,soft)
pdf.showPage()
pdf.save()
master={"w":W,"h":H,"parts":pieces,"pdf":base64.b64encode(out.getvalue()).decode("ascii")}
(root / "assets/pdf-parts.js").write_text("window.checklistPDF="+json.dumps(master,separators=(",",":"))+";\n")
print(len(pieces),"PDF sections,",len(out.getvalue()),"bytes. QR",len(matrix))
