import EventUtil from "../../util/EventUtil.js";
import Base from "./Base.js";
import Bindable from "./Bindable.js";
import Showable from "./Showable.js";
import Popupable from "./Popupable.js";
import ColorUtil from "../../util/ColorUtil.js";

const PAD = 6;
const SV_SIZE = 150;
const HUE_BAR_W = 15;

export default class ColorPicker extends Bindable(Showable(Popupable(Base)), {
  value: { type: "prop" },
}) {
  get _trigger() { return this.swatch; }
  get _popupCloseOnEsc() { return true; }

  render() {
    this.element = this.createElement("div");
    Object.assign(this.element.style, {
      display: "flex", flexDirection: "row", alignItems: "center",
      position: "relative", height: "24px", border: "1px solid var(--color-border)",
      borderRadius: "3px", background: "var(--color-bg)", boxSizing: "border-box", overflow: "hidden",
    });

    this.swatch = this.createElement("div");
    Object.assign(this.swatch.style, {
      cursor: "pointer", background: "var(--color-primary)",
      flexShrink: "0", flexGrow: "0", borderRadius: "3px 0 0 3px",
    });
    this.swatch.addEventListener("click", () => this.togglePopup());

    this.textInput = this.createElement("input");
    this.textInput.type = "text";
    Object.assign(this.textInput.style, {
      flex: "1", border: "none", outline: "none", borderRadius: "0",
      padding: "0 6px", fontSize: "11px", height: "calc(100% - 2px)",
      background: "transparent", color: "var(--color-text)",
      fontFamily: "monospace", boxSizing: "border-box",
    });
    this.textInput.addEventListener("change", () => {
      const v = this.textInput.value.trim();
      if (ColorUtil.isHex(v)) this._setHex(v);
      else this.textInput.value = this.value || "";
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
    if (!this.element.clientHeight) setTimeout(updateLayout, 0);

    this._bindAll();
    return this.element;
  }

  closePopup() {
    super.closePopup();
    this._popup = null;
  }

  _buildPopup() {
    if (!this._hsv) this._hsv = ColorUtil.hexToHsv(this.value || "#ff0000");

    const panel = this.createElement("div");
    const panelW = SV_SIZE + HUE_BAR_W + PAD * 4;
    const panelH = SV_SIZE + PAD * 3;
    Object.assign(panel.style, {
      width: panelW + "px", height: panelH + "px",
      background: "var(--color-bg, #ffffff)", border: "1px solid var(--color-border, #e0e0e0)",
      borderRadius: "6px", boxShadow: "0 4px 16px rgba(0,0,0,0.2)",
      padding: PAD + "px", zIndex: "9999", display: "flex",
      gap: PAD + "px", fontFamily: "sans-serif",
    });

    const svWrap = this._makeDragWrap(SV_SIZE);
    this.svCanvas = this._makeCanvas(SV_SIZE, SV_SIZE);
    svWrap.appendChild(this.svCanvas);
    svWrap.addEventListener("mousedown", (e) => this._svDown(e));
    svWrap.addEventListener("touchstart", (e) => this._svDown(e), { passive: false });
    panel.appendChild(svWrap);
    this.svWrap = svWrap;

    const hueWrap = this._makeDragWrap(HUE_BAR_W);
    this.hueCanvas = this._makeCanvas(HUE_BAR_W, SV_SIZE);
    Object.assign(this.hueCanvas.style, { borderRadius: "3px" });
    hueWrap.appendChild(this.hueCanvas);
    hueWrap.addEventListener("mousedown", (e) => this._hueDown(e));
    hueWrap.addEventListener("touchstart", (e) => this._hueDown(e), { passive: false });
    panel.appendChild(hueWrap);
    this.hueWrap = hueWrap;

    this._drawHue();
    this._drawSv();
    return panel;
  }

  _positionPopup() {
    const rect = this._trigger.getBoundingClientRect();
    const panelW = SV_SIZE + HUE_BAR_W + PAD * 4;
    const panelH = SV_SIZE + PAD * 3;
    let left = rect.left;
    let top = rect.bottom + 4;
    if (left + panelW > window.innerWidth) left = window.innerWidth - panelW - 4;
    if (top + panelH > window.innerHeight) top = rect.top - panelH - 4;
    Object.assign(this._popup.style, {
      position: "fixed", left: left + "px", top: top + "px",
    });
  }

  _makeDragWrap(width) {
    const wrap = this.createElement("div");
    Object.assign(wrap.style, {
      width: width + "px", height: SV_SIZE + "px",
      position: "relative", overflow: "hidden", cursor: "crosshair",
    });
    return wrap;
  }

  _makeCanvas(w, h) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    Object.assign(canvas.style, { width: w + "px", height: h + "px", display: "block" });
    return canvas;
  }

  _startDrag(wrap, e, onPoint) {
    e.preventDefault();
    const move = (ev) => {
      const pt = ev.touches ? ev.touches[0] : ev;
      const rect = wrap.getBoundingClientRect();
      onPoint(pt, rect);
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

  _svDown(e) {
    this._startDrag(this.svWrap, e, (pt, rect) => {
      let x = Math.max(0, Math.min(SV_SIZE, pt.clientX - rect.left));
      let y = Math.max(0, Math.min(SV_SIZE, pt.clientY - rect.top));
      this._hsv.s = (x / SV_SIZE) * 100;
      this._hsv.v = 100 - (y / SV_SIZE) * 100;
      this._onColorChange();
    });
  }

  _hueDown(e) {
    this._startDrag(this.hueWrap, e, (pt, rect) => {
      let y = Math.max(0, Math.min(SV_SIZE, pt.clientY - rect.top));
      this._hsv.h = (y / SV_SIZE) * 360;
      this._onColorChange();
    });
  }

  _drawHue() {
    const ctx = this.hueCanvas.getContext("2d");
    const grad = ctx.createLinearGradient(0, 0, 0, SV_SIZE);
    for (let i = 0; i <= 6; i++) {
      grad.addColorStop(i / 6, ColorUtil.hsvToHex((i / 6) * 360, 100, 100));
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, HUE_BAR_W, SV_SIZE);
    const hY = (this._hsv.h / 360) * SV_SIZE;
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
    ctx.strokeRect(1, hY - 3, HUE_BAR_W - 2, 6);
    ctx.strokeStyle = "#000"; ctx.lineWidth = 1;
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
        const [r, g, b] = ColorUtil.hsvToRgb(h, s, v);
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
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(sx, sy, 5, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#000"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(sx, sy, 6, 0, Math.PI * 2); ctx.stroke();
  }

  _onColorChange() {
    const hex = ColorUtil.hsvToHex(this._hsv.h, this._hsv.s, this._hsv.v);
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
    this._hsv = ColorUtil.hexToHsv(hex);
    this._applyHex(hex);
    if (this._popup) { this._drawHue(); this._drawSv(); }
  }

  setValue() { this._write(this.data.value, this.value); }

  fireChange() {
    if (this.events?.change) EventUtil.compileNormal(this.events.change)?.call(this);
  }

  refreshValue() {
    this.value = this._read(this.data.value);
    if (ColorUtil.isHex(this.value)) {
      this.swatch.style.background = this.value;
      this.textInput.value = this.value;
      this._hsv = ColorUtil.hexToHsv(this.value);
    }
  }
}