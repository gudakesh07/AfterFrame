interface Landing {
  x: number;
  y: number;
  radius: number;
  ridge: boolean;
  start: number;
  fall: number;
}

export function createSnowbank(stage: HTMLElement, canvas: HTMLCanvasElement) {
  const bounds = stage.getBoundingClientRect();
  const width = Math.ceil(bounds.width);
  const height = Math.ceil(bounds.height);
  const bank = canvas.getContext("2d")!;
  canvas.width = width;
  canvas.height = height;

  // Rasterize each glyph once, using its actual DOM position, including line wraps.
  const glyph = document.createElement("canvas");
  const ink = glyph.getContext("2d", { willReadFrequently: true })!;
  const range = document.createRange();
  const landings: Landing[] = [];

  function add(x: number, y: number, radius: number, ridge = false) {
    const fall = 1.4 + Math.random() * 2.4;
    landings.push({ x, y, radius, ridge, fall, start: Math.random() * 32 });
  }

  for (const element of stage.querySelectorAll("h1, p, nav a, a.btn")) {
    if (element.matches(".skip-link")) continue;
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const style = getComputedStyle(node.parentElement!);
      const size = parseFloat(style.fontSize);
      glyph.width = glyph.height = Math.ceil(size * 1.6);
      ink.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      ink.textAlign = "center";
      const metrics = ink.measureText("M");
      const baseline = glyph.height / 2 + (metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2;
      const text = node.textContent!;
      for (let i = 0; i < text.length; i++) {
        if (!text[i].trim()) continue;
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const box = range.getBoundingClientRect();
        if (!box.width) continue;
        ink.clearRect(0, 0, glyph.width, glyph.height);
        ink.fillText(text[i], glyph.width / 2, baseline);
        const pixels = ink.getImageData(0, 0, glyph.width, glyph.height).data;
        const radius = Math.min(2.6, size * .075);
        const left = box.left + box.width / 2 - bounds.left - glyph.width / 2;
        const top = box.top + box.height / 2 - bounds.top - glyph.height / 2;
        for (let x = 0; x < glyph.width; x += Math.max(2, Math.round(radius * 1.4))) {
          for (let y = 0; y < glyph.height; y++) {
            if (pixels[(y * glyph.width + x) * 4 + 3] < 128) continue;
            add(left + x, top + y, radius);
            break;
          }
        }
      }
    }
  }

  for (const icon of stage.querySelectorAll("nav svg")) {
    const box = icon.getBoundingClientRect();
    for (let x = 2; x < box.width - 2; x += 3) {
      add(box.left - bounds.left + x, box.top - bounds.top + 2, 1.4);
    }
  }

  const button = stage.querySelector("a.btn")!.getBoundingClientRect();
  const corner = button.height / 2;
  for (let x = 0; x < button.width; x += 3) {
    const dx = Math.max(0, corner - x, x - button.width + corner);
    const y = corner - Math.sqrt(corner * corner - dx * dx);
    add(button.left - bounds.left + x, button.top - bounds.top + y - 2, 3.5, true);
  }

  const buttonLeft = button.left - bounds.left;
  const buttonTop = button.top - bounds.top - 2;
  const edge = (x: number) => {
    const dx = Math.max(0, corner - x, x - button.width + corner);
    return buttonTop + corner - Math.sqrt(Math.max(0, corner * corner - dx * dx));
  };
  const cap = bank.createLinearGradient(0, buttonTop - 9, 0, buttonTop);
  cap.addColorStop(0, "#fff");
  cap.addColorStop(.65, "#eef5fd");
  cap.addColorStop(1, "#d7e6f6");
  const deposits = new Float32Array(Math.ceil(button.width) + 1);
  function growRidge(x: number) {
    const center = Math.round(x - buttonLeft);
    const left = Math.max(0, center - 16);
    const right = Math.min(deposits.length - 1, center + 16);
    bank.fillStyle = cap;
    bank.beginPath();
    for (let i = left; i <= right; i++) {
      const distance = (i - center) / 16;
      deposits[i] += .8 * (1 - distance * distance) ** 2;
      const thickness = Math.min(8, deposits[i]) * (1 + .16 * Math.sin(i / 9));
      bank.lineTo(buttonLeft + i, edge(i) - thickness);
    }
    for (let i = right; i >= left; i--) bank.lineTo(buttonLeft + i, edge(i));
    bank.fill();
  }

  let elapsed = 0;
  return (ctx: CanvasRenderingContext2D, dt: number) => {
    elapsed += dt;
    ctx.fillStyle = "#fff";
    for (let i = landings.length - 1; i >= 0; i--) {
      const flake = landings[i];
      const t = (elapsed - flake.start) / flake.fall;
      if (t < 0) continue;
      if (t >= 1) {
        if (flake.ridge) {
          growRidge(flake.x);
        } else {
          const { x, y, radius } = flake;
          const snow = bank.createLinearGradient(0, y - radius, 0, y + 1);
          snow.addColorStop(0, "#fff");
          snow.addColorStop(1, "#d7e6f6");
          bank.fillStyle = snow;
          bank.beginPath();
          bank.moveTo(x - radius * 1.6, y + 1);
          bank.quadraticCurveTo(x, y - radius * 1.8, x + radius * 1.6, y + 1);
          bank.fill();
        }
        landings.splice(i, 1);
      } else {
        const distance = Math.min(flake.y, 110);
        ctx.globalAlpha = Math.min(1, t * 5) * .8;
        ctx.fillRect(flake.x + Math.sin(t * 7) * (1 - t) * 8, flake.y - distance * (1 - t), 2, 2);
      }
    }
    ctx.globalAlpha = 1;
  };
}
