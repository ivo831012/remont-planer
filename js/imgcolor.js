// Средният цвят на снимката на продукта (само ако магазинът позволява четене на снимката)
const colorCache = {};
export function imageColor(url) {
  if (!url) return Promise.resolve(null);
  if (url in colorCache) return colorCache[url];
  colorCache[url] = new Promise((res) => {
    const img = new Image(); img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = c.height = 48;
        const x = c.getContext('2d'); x.drawImage(img, 0, 0, 48, 48);
        const px = x.getImageData(0, 0, 48, 48).data;
        let r = 0, g = 0, b = 0, n = 0;
        for (let i = 0; i < px.length; i += 4) {
          const R = px[i], G = px[i + 1], Bc = px[i + 2];
          if (R > 235 && G > 235 && Bc > 235) continue; // бял фон
          if (Math.max(R, G, Bc) - Math.min(R, G, Bc) < 8 && R > 200) continue;
          r += R; g += G; b += Bc; n++;
        }
        res(n > 40 ? `rgb(${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)})` : null);
      } catch { res(null); }
    };
    img.onerror = () => res(null);
    setTimeout(() => res(null), 6000);
    img.src = url;
  });
  return colorCache[url];
}
