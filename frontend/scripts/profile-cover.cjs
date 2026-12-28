// Rebuild the local panoramic artwork with node scripts/profile-cover.cjs.
const sharp = require('sharp');
const width = 2160, height = 720;
const data = Buffer.alloc(width * height * 3);
let seed = 812;
const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
const values = Array.from({length:65536}, () => random() - .5);
const blend = (a,b,t) => a + (b-a)*t;
const smooth = t => t*t*(3-2*t);
const clamp = t => Math.max(0,Math.min(1,t));
function noise(x,y) {
  const i=Math.floor(x), j=Math.floor(y), a=smooth(x-i), b=smooth(y-j);
  const v=(dx,dy)=>values[((i+dx)&255)+(((j+dy)&255)<<8)];
  return blend(blend(v(0,0),v(1,0),a),blend(v(0,1),v(1,1),a),b);
}
function rough(x,y) {
  let total=0;
  for(let n=1;n<=128;n*=2) total+=noise(x*n,y*n)/Math.pow(n,.84);
  return total;
}
function paint(x,y,r,g,b) {
  const p=(y*width+x)*3, grain=(random()-.5)*6;
  data[p]=clamp((r+grain)/255)*255;
  data[p+1]=clamp((g+grain)/255)*255;
  data[p+2]=clamp((b+grain)/255)*255;
}
const sun=0.68;
for(let x=0;x<width;x++) {
  const u=x/width, dx=(u-sun)*3;
  for(let y=0;y<height;y++) {
    const v=y/height, dy=v-.477;
    const glow=Math.exp(-Math.hypot(dx*.62,dy*1.25)*3);
    const d=Math.hypot(dx,dy);
    const haze=rough(u*9,v*32+2)*12*glow;
    const rim=85*Math.exp(-Math.abs(d-.118)*65)+120*Math.exp(-d*6);
    const core=d<.118 ? 185 : 0;
    const star=random()>.9992 ? random()*145 : 0;
    const light=glow*270+haze+v*22;
    paint(x,y,14+light+rim+core+star,14+light*.48+rim*.75+core+star,27+light*.23+rim*.46+core+star);
  }
}
// Layered ridges. Sample successive cross sections toward the viewer for relief.
for(let k=0;k<5;k++) {
  const line=new Float32Array(width);
  for(let x=0;x<width;x++) {
    const u=x/width;
    line[x]=.58+.104*k - Math.pow(Math.abs(u-sun),.8)*.42
      -.25*Math.exp(-Math.pow((u-.89-k*.022)/.078,2))
      -.145*Math.exp(-Math.pow((u-.43+k*.048)/.08,2))
      +rough(u*16,k*11+5)*.125;
  }
  const floor=Array.from(line);
  for(let z=0;z<=300;z++) {
    let prev=0;
    for(let x=0;x<width;x++) {
      const u=x/width, depth=z/300;
      const t=x+Math.round(depth*(u-sun)*290);
      const h=line[Math.max(0,Math.min(width-1,t))]+depth*.64+rough(u*38+k*60,depth*6+48)*.075;
      const face=clamp((h-prev)*420*(u<sun?1:-1));
      prev=h;
      const end=Math.min(height,Math.floor(h*height));
      const start=z===0?end:Math.floor(floor[x]*height);
      floor[x]=z===0?h:Math.max(floor[x],h);
      const mist=(1-k*.21)*Math.exp(-Math.abs(u-sun)*3)*(.65+depth);
      const light=face*55*(1-.185*k)*Math.exp(-depth*7);
      for(let y=start;y<end;y++)paint(x,y,10+mist*221+light,10+mist*105+light*.57,18+mist*58+light*.38);
    }
  }
}
sharp(data,{raw:{width,height,channels:3}}).webp({quality:90}).toFile('public/profile-cover.webp');
