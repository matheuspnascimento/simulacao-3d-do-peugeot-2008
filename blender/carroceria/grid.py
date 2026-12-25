from PIL import Image,ImageDraw,ImageFont
U='fotos/'
F={'A':'a140caf5-image.jpg','B':'96e7b263-image.jpg','C':'108b7648-image.jpg','D':'161229d5-image.jpg'}
def crop(k,box,s,name,st):
    im=Image.open(U+F[k]).convert('RGB').crop(box).resize(((box[2]-box[0])*s,(box[3]-box[1])*s),Image.LANCZOS);d=ImageDraw.Draw(im,'RGBA');f=ImageFont.load_default(15)
    for x in range(-(-box[0]//st)*st,box[2],st):
        X=(x-box[0])*s;d.line([X,0,X,im.height],fill=(255,0,255,90));d.text((X+2,1),str(x),fill=(255,0,0),font=f)
    for y in range(-(-box[1]//st)*st,box[3],st):
        Y=(y-box[1])*s;d.line([0,Y,im.width,Y],fill=(0,160,255,110));d.text((1,Y+1),str(y),fill=(0,0,255),font=f)
    im.save(name+'.png')
crop('A',(80,260,760,1020),2,'A1',40);crop('A',(700,260,1400,900),2,'A2',40)
crop('B',(10,50,330,450),4,'B1',20);crop('B',(310,50,620,430),4,'B2',20)
crop('C',(20,30,330,420),4,'C1',20);crop('C',(300,90,615,410),4,'C2',20)
crop('D',(60,60,360,430),4,'D1',20);crop('D',(330,40,610,330),4,'D2',20)
