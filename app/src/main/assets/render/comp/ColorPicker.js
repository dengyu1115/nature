import Reactive from "../../util/Reactive.js";
import EventUtil from "../../util/EventUtil.js";
import Base from "./Base.js";
import Bindable from "./Bindable.js";
import Showable from "./Showable.js";

const PAD = 6;
const SV_SIZE = 150;
const HUE_BAR_W = 15;

export default class ColorPicker extends Bindable(Showable(Base)) {
  render() {
    this.element = this.createElement("div");
    this.element.style.display = "flex";
    this.element.style.flexDirection = "row";
    this.element.style.alignItems = "center";
    this.element.style.position = "relative";
    this.element.style.height = "24px";
    this.element.style.border = "1px solid var(--color-border)";
    this.element.style.borderRadius = "3px";
    this.element.style.background = "var(--color-bg)";
    this.element.style.boxSizing = "border-box";
    this.element.style.overflow = "hidden";

    this.swatch = this.createElement("div");
    Object.assign(this.swatch.style, {
      cursor: "pointer",
      background: "var(--color-primary)",
      flexShrink: "0",
      flexGrow: "0",
      borderRadius: "3px 0 0 3px",
    });
    this.swatch.addEventListener("click", () => {
      this._togglePanel();
    });

    this.textInput = this.createElement("input");
    this.textInput.type = "text";
    Object.assign(this.textInput.style, {
      flex: "1",
      border: "none",
      outline: "none",
      borderRadius: "0",
      padding: "0 6px",
      fontSize: "11px",
      height: "calc(100% - 2px)",
      background: "transparent",
      color: "var(--color-text)",
      fontFamily: "monospace",
      boxSizing: "border-box",
    });
    this.textInput.addEventListener("change", () => {
      let v = this.textInput.value.trim();
      if (/^#[0-9a-fA-F]{6}$/.test(v)) {
        this._setHex(v);
      } else {
        this.textInput.value = this.value || "";
      }
    });

    document.addEventListener("click", (e) => {
      if (this.panel && !this.panel.contains(e.target) && e.target !== this.swatch) {
        this._closePanel();
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") this._closePanel();
    });

    this.element.append(this.swatch, this.textInput);

    const updateLayout = () => {
      const h = this.element.clientHeight || 24;
      const size = Math.max(0, h - 2);
      this.swatch.style.width = size + "px";
      this.swatch.style.height = size + "px";
      this.textInput.style.height = size + "px";
    };
    updateLayout();
    if (!this.element.clientHeight) {
      setTimeout(updateLayout, 0);
    }

    this.refreshShow();
    this.refreshValue();
    return this.element;
  }

  _togglePanel() {
    if (this.panel) {
      this._closePanel();
    } else {
      this._openPanel();
    }
  }

  _openPanel() {
    if (!this._hsv) this._hsv = this._hexToHsv(this.value || "#ff0000");

    const panel = this.createElement("div");
    this.panel = panel;
    const panelW = SV_SIZE + HUE_BAR_W + PAD * 4;
    const panelH = SV_SIZE + PAD * 3;
    Object.assign(panel.style, {
      position: "fixed",
      width: panelW + "px",
      height: panelH + "px",
      background: "var(--color-bg, #ffffff)",
      border: "1px solid var(--color-border, #e0e0e0)",
      borderRadius: "6px",
      boxShadow: "0 4px 16px rgba(0,0,0,0.2)",
      padding: PAD + "px",
      zIndex: "9999",
      display: "flex",
      gap: PAD + "px",
      fontFamily: "sans-serif",
    });

    const svWrap = this.createElement("div");
    Object.assign(svWrap.style, {
      width: SV_SIZE + "px",
      height: SV_SIZE + "px",
      position: "relative",
      overflow: "hidden",
      cursor: "crosshair",
    });
    svWrap.addEventListener("mousedown", (e) => this._svDown(e));
    svWrap.addEventListener("touchstart", (e) => this._svDown(e), { passive: false });

    this.svCanvas = document.createElement("canvas");
    this.svCanvas.width = SV_SIZE;
    this.svCanvas.height = SV_SIZE;
    Object.assign(this.svCanvas.style, {
      width: SV_SIZE + "px",
      height: SV_SIZE + "px",
      display: "block",
    });
    svWrap.appendChild(this.svCanvas);
    panel.appendChild(svWrap);
    this.svWrap = svWrap;

    const hueWrap = this.createElement("div");
    Object.assign(hueWrap.style, {
      width: HUE_BAR_W + "px",
      height: SV_SIZE + "px",
      position: "relative",
      cursor: "pointer",
    });
    hueWrap.addEventListener("mousedown", (e) => this._hueDown(e));
    hueWrap.addEventListener("touchstart", (e) => this._hueDown(e), { passive: false });

    this.hueCanvas = document.createElement("canvas");
    this.hueCanvas.width = HUE_BAR_W;
    this.hueCanvas.height = SV_SIZE;
    Object.assign(this.hueCanvas.style, {
      width: HUE_BAR_W + "px",
      height: SV_SIZE + "px",
      display: "block",
      borderRadius: "3px",
    });
    hueWrap.appendChild(this.hueCanvas);
    panel.appendChild(hueWrap);
    this.hueWrap = hueWrap;

    this._drawHue();
    this._drawSv();

    document.body.appendChild(panel);

    const rect = this.swatch.getBoundingClientRect();
    let left = rect.left;
    let top = rect.bottom + 4;
    if (left + panelW > window.innerWidth) {
      left = window.innerWidth - panelW - 4;
    }
    if (top + panelH > window.innerHeight) {
      top = rect.top - panelH - 4;
    }
    panel.style.left = left + "px";
    panel.style.top = top + "px";
  }

  _closePanel() {
    if (this.panel) {
      this.panel.remove();
      this.panel = null;
    }
  }

  _drawHue() {
    const ctx = this.hueCanvas.getContext("2d");
    const grad = ctx.createLinearGradient(0, 0, 0, SV_SIZE);
    for (let i = 0; i <= 6; i++) {
      const h = (i / 6) * 360;
      grad.addColorStop(i / 6, this._hsvToHex(h, 100, 100));
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, HUE_BAR_W, SV_SIZE);

    const hY = (this._hsv.h / 360) * SV_SIZE;
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.strokeRect(1, hY - 3, HUE_BAR_W - 2, 6);
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, hY - 3.5, HUE_BAR_W - 1, 7);
  }

  _drawSv() {
    const ctx = this.svCanvas.getContext("2d");
    const h = this._hsv.h;

    const img = ctx.createImageData(SV_SIZE, SV_SIZE);
    for (let y = 0; y < SV_SIZE; y++) {
      const v = 100 - (y / SV_SIZE) * 100;
      for (let x = 0; x < SV_SIZE; x++) {
        const s = (x / SV_SIZE) * 100;
        const [r, g, b] = this._hsvToRgb(h, s, v);
        const idx = (y * SV_SIZE + x) * 4;
        img.data[idx] = r;
        img.data[idx + 1] = g;
        img.data[idx + 2] = b;
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    const sx = (this._hsv.s / 100) * SV_SIZE;
    const sy = ((100 - this._hsv.v) / 100) * SV_SIZE;
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(sx, sy, 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  _svDown(e) {
    e.preventDefault();
    const move = (ev) => {
      const pt = ev.touches ? ev.touches[0] : ev;
      const rect = this.svWrap.getBoundingClientRect();
      let x = pt.clientX - rect.left;
      let y = pt.clientY - rect.top;
      x = Math.max(0, Math.min(SV_SIZE, x));
      y = Math.max(0, Math.min(SV_SIZE, y));
      this._hsv.s = (x / SV_SIZE) * 100;
      this._hsv.v = 100 - (y / SV_SIZE) * 100;
      this._onColorChange();
    };
    move(e);
    const up = () => {
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mouseup", up);
      document.removeEventListener("touchmove", move);
      document.removeEventListener("touchend", up);
    };
    document.addEventListener("mousemove", move);
    document.addEventListener("mouseup", up);
    document.addEventListener("touchmove", move, { passive: false });
    document.addEventListener("touchend", up);
  }

  _hueDown(e) {
    e.preventDefault();
    const move = (ev) => {
      const pt = ev.touches ? ev.touches[0] : ev;
      const rect = this.hueWrap.getBoundingClientRect();
      let y = pt.clientY - rect.top;
      y = Math.max(0, Math.min(SV_SIZE, y));
      this._hsv.h = (y / SV_SIZE) * 360;
      this._onColorChange();
    };
    move(e);
    const up = () => {
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mouseup", up);
      document.removeEventListener("touchmove", move);
      document.removeEventListener("touchend", up);
    };
    document.addEventListener("mousemove", move);
    document.addEventListener("mouseup", up);
    document.addEventListener("touchmove", move, { passive: false });
    document.addEventListener("touchend", up);
  }

  _onColorChange() {
    const hex = this._hsvToHex(this._hsv.h, this._hsv.s, this._hsv.v);
    this._applyHex(hex);
    this._drawHue();
    this._drawSv();
  }

  _applyHex(hex) {
    this.value = hex;
    this.swatch.style.background = hex;
    this.textInput.value = hex;
    this.setValue();
    this.fireChange();
  }

  _setHex(hex) {
    this._hsv = this._hexToHsv(hex);
    this._applyHex(hex);
    if (this.panel) {
      this._drawHue();
      this._drawSv();
    }
  }

  setValue() {
    const path = this.data.value?.path;
    if (path) {
      Reactive.set(window.data, path, this.value, this);
    }
  }

  fireChange() {
    if (this.events?.change) {
      const func = EventUtil.compileNormal(this.events.change);
      func?.call(this);
    }
  }

  refreshValue() {
    const path = this.data.value?.path;
    if (path) {
      this.value = Reactive.get(window.data, path);
      if (this.value && /^#[0-9a-fA-F]{6}$/.test(this.value)) {
        this.swatch.style.background = this.value;
        this.textInput.value = this.value;
        this._hsv = this._hexToHsv(this.value);
      }
    }
  }

  _hsvToRgb(h, s, v) {
    s /= 100;
    v /= 100;
    const c = v * s;
    const hh = (h % 360) / 60;
    const x = c * (1 - Math.abs((hh % 2) - 1));
    let r = 0, g = 0, b = 0;
    if (hh >= 0 && hh < 1) { r = c; g = x; b = 0; }
    else if (hh < 2) { r = x; g = c; b = 0; }
    else if (hh < 3) { r = 0; g = c; b = x; }
    else if (hh < 4) { r = 0; g = x; b = c; }
    else if (hh < 5) { r = x; g = 0; b = c; }
    else { r = c; g = 0; b = x; }
    const m = v - c;
    return [
      Math.round((r + m) * 255),
      Math.round((g + m) * 255),
      Math.round((b + m) * 255),
    ];
  }

  _hsvToHex(h, s, v) {
    const [r, g, b] = this._hsvToRgb(h, s, v);
    return "#" + [r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("");
  }

  _hexToHsv(hex) {
    if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex)) {
      return { h: 0, s: 0, v: 100 };
    }
    const r = parseInt(hex.slice(1, 3), 16) / 255;
    const g = parseInt(hex.slice(3, 5), 16) / 255;
    const b = parseInt(hex.slice(5, 7), 16) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const d = max - min;
    let h = 0;
    if (d !== 0) {
      if (max === r) h = ((g - b) / d) % 6;
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
      if (h < 0) h += 360;
    }
    const s = max === 0 ? 0 : (d / max) * 100;
    const v = max * 100;
    return { h, s, v };
  }
}