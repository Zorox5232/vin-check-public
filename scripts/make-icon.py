from PIL import Image, ImageDraw, ImageFont
S = 1024
im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(im)
m = Image.new('L', (S, S), 0)
ImageDraw.Draw(m).rounded_rectangle((0, 0, S - 1, S - 1), 150, fill=255)
bg = Image.new('RGBA', (S, S), '#141413')
b = ImageDraw.Draw(bg)
b.rectangle((0, 780, S, S), fill='#ffe600')
f = ImageFont.truetype('C:/Windows/Fonts/ariblk.ttf', 400)
b.text((S / 2, 400), 'VIN', font=f, fill='#f5f5f2', anchor='mm')
im.paste(bg, (0, 0), m)
im.resize((256, 256), Image.LANCZOS).save('assets/icon.png')
im.save('assets/icon.ico', sizes=[(s, s) for s in (16, 24, 32, 48, 64, 128, 256)])
