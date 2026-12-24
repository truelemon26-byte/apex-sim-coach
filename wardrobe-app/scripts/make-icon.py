# Apex Wardrobe Creator icon: carbon disc, red/orange apex chevrons, a clothes-hanger + driver helmet mark.
from PIL import Image, ImageDraw
S = 1024
im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(im)
# rounded carbon square with subtle gradient
for y in range(S):
    t = y / S
    c = (int(28 - 14 * t), int(22 - 12 * t), int(20 - 10 * t), 255)
    d.line([(0, y), (S, y)], fill=c)
mask = Image.new('L', (S, S), 0)
ImageDraw.Draw(mask).rounded_rectangle([16, 16, S - 16, S - 16], radius=210, fill=255)
im.putalpha(mask)
d = ImageDraw.Draw(im)
d.rounded_rectangle([16, 16, S - 16, S - 16], radius=210, outline=(226, 59, 47, 255), width=22)
# apex chevrons
def chev(x, col, w=70):
    d.polygon([(x, 760), (x + w, 760), (x + w + 190, 250), (x + 190, 250)], fill=col)
chev(150, (255, 70, 40, 255))
chev(300, (255, 130, 40, 255))
# hanger hook + shoulders on the right
cx = 690
d.arc([cx - 46, 210, cx + 46, 302], start=200, end=420, fill=(246, 241, 236, 255), width=26)
d.line([(cx, 300), (cx, 372)], fill=(246, 241, 236, 255), width=26)
d.line([(cx, 372), (cx - 190, 520)], fill=(246, 241, 236, 255), width=30)
d.line([(cx, 372), (cx + 190, 520)], fill=(246, 241, 236, 255), width=30)
d.line([(cx - 200, 520), (cx + 200, 520)], fill=(246, 241, 236, 255), width=30)
im.save('build/icon.png')
im.resize((256, 256), Image.LANCZOS).save('build/icon-256.png')
im.save('build/icon.ico', sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
print('icon ok')
