// Open eclipse.html locally to regenerate the responsive WebP files in a browser.
// Paint once per size. CSS moves the finished layer, avoiding a full-screen render loop.
function paint(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx || !canvas.clientWidth || !canvas.clientHeight) return;
  const scale = Math.min(1.5, 1.5, 2200 / canvas.clientWidth);
  const width = canvas.width = Math.floor(canvas.clientWidth * scale);
  const height = canvas.height = Math.floor(canvas.clientHeight * scale);
  ctx.scale(scale, scale);
  const w = width / scale, h = height / scale;
  let seed = 32;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;

  // The warmth falls off both along the arc and with distance from the limb.
  const pixels = ctx.createImageData(width, height);
  const rgb = pixels.data;
  const radius = Math.max(530, w * .99);
  // Reuse the arc and falloff across scanlines instead of computing exponentials per pixel.
  const columns = Array.from({length:width}, (_, x) => {
    const u = (x / scale - w / 2) / radius;
    return { edge:h - 126 + radius * (1 - Math.sqrt(1-u*u)),
      energy: Math.max(0, 1 - 3.8*u*u), hot: Math.exp(-u*u*28) };
  });
  const falloff = Array.from({length:Math.ceil(Math.max(h,w)*4)+1}, (_, i) => {
    const d = i / 4;
    return { haze:Math.exp(-d/104), inner:Math.exp(-d/33),
      glow:Math.exp(-d/18), reflected:Math.exp(-d/6), rim:Math.exp(-d*.92) };
  });
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i += 4) {
      const {edge, energy, hot} = columns[x];
      const d = edge - y / scale;
      const lightAt = falloff[Math.min(falloff.length - 1, Math.round(Math.abs(d)*4))];
      const haze = d > 0 ? lightAt.haze : lightAt.inner;
      const glow = d > 0 ? lightAt.glow : lightAt.reflected;
      const rim = lightAt.rim;
      const dust = (random() - .5) * (4 + 16*haze);
      const light = energy * (d < -1 ? .4 : 1);
      rgb[i] = 8 + dust + light*(haze*149 + glow*143) + rim*energy*340;
      rgb[i+1] = 9 + dust + light*(haze*46 + glow*(79+hot*75)) + rim*energy*271;
      rgb[i+2] = 14 + dust + light*(haze*8 + glow*(24+hot*58)) + rim*energy*187;
      rgb[i+3] = 255;
    }
  }
  ctx.putImageData(pixels,0,0);
  for (let i = 0; i < w * .6; i++) {
    const x = random()*w, y = random()*h;
    const r = random()**4;
    const d = h - 126 + (x-w/2)**2/(2*radius) - y;
    if (d < 1) continue;
    ctx.fillStyle = d < 100 ? '#ffbd8b' : '#fff1e8';
    ctx.globalAlpha = (.12+random()*.66)*(r+.2);
    ctx.beginPath();
    ctx.arc(x,y,.25 + r*.8,0,2*Math.PI);
    ctx.fill();
  }
}


for (const [width, height, file] of [[1480,820,'eclipse-wide'],[480,660,'eclipse-small']]) {
  const canvas = document.createElement('canvas');
  canvas.style.width = width + 'px';
  canvas.style.height = height + 'px';
  document.body.appendChild(canvas);
  paint(canvas);
  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/webp', .91);
  link.download = file + '.webp';
  link.textContent = 'Download ' + link.download;
  document.body.prepend(link, document.createElement('br'));
}
