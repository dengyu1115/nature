const C = {
  ZOOM_IN: 1.03,
  ZOOM_OUT: 0.97,
  SCALE_MIN: 0.2,
  SCALE_MAX: 8,
  LONG_PRESS_MS: 500,
  DRAG_THRESHOLD: 5,
  HOVER_THRESHOLD: 20,
  AXIS_MARGIN: 25,
  PADDING_LABEL: 10,
};

export default class ChartBase {
  constructor(canvas, config) {
    if (!window.__chartInstances) window.__chartInstances = [];
    window.__chartInstances.push(this);
    this._cssWidth = canvas.clientWidth || canvas.width;
    this._cssHeight = canvas.clientHeight || canvas.height;
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.dpr = window.devicePixelRatio || 1;
    canvas.width = this._cssWidth * this.dpr;
    canvas.height = this._cssHeight * this.dpr;
    this.config = {
      spacing: 20 * this.dpr,
      scale: 1,
      transX: 0,
      ...config,
    };
    this.theme = this.getThemeColors();
    this.isDragging = false;
    this.lastMouseX = 0;
    this.hoverData = null;
    this.mouseX = 0;
    this.mouseY = 0;
    this.pointers = new Map();
    this.initialPinchDistance = 0;
    this.initialScale = 1;
    this.initialTransX = 0;
    canvas.style.touchAction = "none";
    this.hiddenLegendItems = new Set();
    this._listeners = [];
  }

  destroy() {
    this._listeners.forEach(({ target, type, handler }) => {
      target.removeEventListener(type, handler);
    });
    this._listeners = [];
    if (this.longPressTimer) clearTimeout(this.longPressTimer);
    if (window.__chartInstances) {
      const idx = window.__chartInstances.indexOf(this);
      if (idx >= 0) window.__chartInstances.splice(idx, 1);
    }
  }

  _addListener(target, type, handler, options) {
    target.addEventListener(type, handler, options);
    this._listeners.push({ target, type, handler });
  }

  getThemeColors() {
    const s = getComputedStyle(document.documentElement);
    const g = (name, def) => (s.getPropertyValue(name) || def).trim() || def;
    return {
      text: g("--color-text", "#333"),
      textSecondary: g("--color-text-secondary", "#555"),
      textPlaceholder: g("--color-text-placeholder", "#999"),
      border: g("--color-border", "#ccc"),
      grid: g("--color-border", "#eee"),
      bg: g("--color-bg", "#ffffff"),
      bgSoft: g("--color-bg-soft", "#f5f5f5"),
    };
  }

  refreshTheme() {
    this.theme = this.getThemeColors();
    this.draw();
  }

  initTransX() {
    const width = this.chartArea.width || 0;
    const maxIndex = (this.config.data?.length || 0) - 1;
    const baseSpacing = this.config.spacing;

    const initialCount = this.config.initialCount;
    if (initialCount && initialCount > 0 && initialCount <= maxIndex + 1) {
      const totalWidth = width - baseSpacing;
      this.config.scale = totalWidth / (initialCount * baseSpacing);
    }

    const spacing = baseSpacing * this.config.scale;
    this.config.transX = width - maxIndex * spacing;
  }

  resetCtxState() {
    const ctx = this.ctx;
    ctx.textAlign = "start";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = this.theme.text;
    ctx.strokeStyle = this.theme.text;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 1;
    ctx.setLineDash([]);
  }

  calcDataRangeIndices(length) {
    const { spacing, transX, scale } = this.config;
    const width = this.chartArea.width;
    const density = spacing * scale;
    const max = length - 1;
    const start = Math.max(0, Math.floor(-transX / density));
    const end = Math.min(max, Math.ceil((width - transX) / density));
    return { start, end };
  }

  calcDataRange(data, fields, dataRangeIndices, paddingRatio = 0.1) {
    const { start, end } = dataRangeIndices;
    let min = Infinity;
    let max = -Infinity;
    for (let i = start; i <= end; i++) {
      fields.forEach((field) => {
        if (data[i]?.[field] != null) {
          min = Math.min(min, data[i][field]);
          max = Math.max(max, data[i][field]);
        }
      });
    }
    if (min === Infinity || max === -Infinity) {
      return { min: 0, max: 1 };
    }
    const padding = (max - min) * paddingRatio;
    return {
      min: min - padding,
      max: max + padding,
    };
  }

  _toY(value, range, areaY, areaH) {
    return areaY + areaH - ((value - range.min) / (range.max - range.min)) * areaH;
  }

  getLegendItems() {
    return [];
  }

  drawLegend() {
    const legendItems = this.getLegendItems();
    if (!legendItems || legendItems.length === 0) return;
    this.legendPositions = [];
    const dpr = this.dpr;
    legendItems.forEach((item, currentIndex) => {
      const itemX = item.x || currentIndex * 80 * dpr;
      const itemY = item.y || 0;
      if (item.drawIcon) item.drawIcon(itemX, itemY);
      this.ctx.fillStyle = item.visible !== false ? this.theme.text : this.theme.textPlaceholder;
      this.ctx.textAlign = "left";
      this.ctx.textBaseline = "middle";
      this.ctx.fillText(item.name, itemX + 12 * dpr, itemY);
      this.legendPositions.push({
        key: item.key,
        x: itemX,
        y: itemY,
        width: 80 * dpr,
        height: 20 * dpr,
        handler: () => this.toggleLegendVisibility(item.key),
      });
    });
  }

  toggleLegendVisibility(key) {
    if (this.hiddenLegendItems.has(key)) {
      this.hiddenLegendItems.delete(key);
    } else {
      this.hiddenLegendItems.add(key);
    }
    this.draw();
  }

  isLegendItemVisible(key) {
    return !this.hiddenLegendItems.has(key);
  }

  drawHorizontalGridlines(y, height, count, strokeStyle = null) {
    const { x, width } = this.chartArea;
    const dpr = this.dpr;
    this.ctx.beginPath();
    this.ctx.strokeStyle = strokeStyle || this.theme.grid;
    this.ctx.lineWidth = 1 * dpr;
    for (let i = 0; i <= count; i++) {
      const yi = y + height - (i * height) / count;
      this.ctx.moveTo(x - C.AXIS_MARGIN * dpr, yi);
      this.ctx.lineTo(x + width + C.AXIS_MARGIN * dpr, yi);
    }
    this.ctx.stroke();
  }

  drawVerticalGridlines(getXi, getY, strokeStyle = null) {
    const { scale, spacing } = this.config;
    const { start, end } = this.dataRangeIndices;
    const dpr = this.dpr;
    const pointPixel = spacing * scale;
    this.ctx.font = 12 * dpr + "px Arial";
    const sampleLabel = this.config.labels
      ? this.config.labels.reduce((m, l) => Math.max(m, this.ctx.measureText(l || "").width), 0)
      : 48 * dpr;
    const step = Math.max(1, Math.ceil((sampleLabel + C.PADDING_LABEL * dpr) / pointPixel));
    this.ctx.beginPath();
    this.ctx.strokeStyle = strokeStyle || this.theme.grid;
    this.ctx.lineWidth = 1 * dpr;
    for (let i = start; i <= end; i++) {
      if (i % step === 0) {
        const xi = getXi(i);
        const yi = getY(i);
        this.ctx.moveTo(xi, yi.start);
        this.ctx.lineTo(xi, yi.end);
      }
    }
    this.ctx.stroke();
  }

  drawAxisLine(x1, y1, x2, y2, strokeStyle = null) {
    this.ctx.beginPath();
    this.ctx.strokeStyle = strokeStyle || this.theme.border;
    this.ctx.lineWidth = 1 * this.dpr;
    this.ctx.moveTo(x1, y1);
    this.ctx.lineTo(x2, y2);
    this.ctx.stroke();
  }

  drawAxisLabel(x, y, text, textAlign = "center", fillStyle = null) {
    this.ctx.fillStyle = fillStyle || this.theme.text;
    this.ctx.textAlign = textAlign;
    this.ctx.fillText(text, x, y);
  }

  constrainTranslation() {
    const { transX, spacing, scale } = this.config;
    const { width } = this.chartArea;
    const maxIndex = (this.config.data?.length || 0) - 1;
    const min = width - maxIndex * spacing * scale;
    const max = 0;
    this.config.transX = Math.max(min, Math.min(max, transX));
  }

  calcDatumIndex(index) {
    const { transX, spacing, scale } = this.config;
    const { x } = this.chartArea;
    return x + transX + index * spacing * scale;
  }

  getDistance(pointer1, pointer2) {
    const dx = pointer1.clientX - pointer2.clientX;
    const dy = pointer1.clientY - pointer2.clientY;
    return Math.sqrt(dx * dx + dy * dy);
  }

  setupEventListeners() {
    const dpr = this.dpr;

    this._addListener(this.canvas, "wheel", (event) => {
      event.preventDefault();
      if (event.deltaY === 0) return;
      const zoom = event.deltaY < 0 ? C.ZOOM_IN : C.ZOOM_OUT;
      const rect = this.canvas.getBoundingClientRect();
      const xi = (event.clientX - rect.left) * dpr;
      this.config.transX = xi - (xi - this.config.transX) * zoom;
      this.config.scale = Math.max(C.SCALE_MIN, Math.min(C.SCALE_MAX, this.config.scale * zoom));
      this.constrainTranslation();
      this.draw();
    }, { passive: false });

    const handlePointerDown = (event) => {
      this.pointers.set(event.pointerId, {
        clientX: event.clientX * dpr,
        clientY: event.clientY * dpr,
      });
      this.longPressTimer = null;
      this.hasLongPressed = false;
      if (this.pointers.size === 1) {
        this.lastMouseX = event.clientX * dpr;
        this.longPressTimer = setTimeout(() => {
          this.hasLongPressed = true;
          this.isDragging = false;
          const rect = this.canvas.getBoundingClientRect();
          this.mouseX = (event.clientX - rect.left) * dpr;
          this.mouseY = (event.clientY - rect.top) * dpr;
          this.handleHover();
        }, C.LONG_PRESS_MS);
      } else if (this.pointers.size === 2) {
        const pointersArray = Array.from(this.pointers.values());
        this.initialPinchDistance = this.getDistance(pointersArray[0], pointersArray[1]);
        this.initialScale = this.config.scale;
        this.initialTransX = this.config.transX;
        this.isDragging = false;
        if (this.longPressTimer) {
          clearTimeout(this.longPressTimer);
          this.longPressTimer = null;
        }
      }
      this.hoverData = null;
    };

    const handlePointerUp = (event) => {
      this.pointers.delete(event.pointerId);
      if (this.longPressTimer) {
        clearTimeout(this.longPressTimer);
        this.longPressTimer = null;
      }
      this.isDragging = false;
      this.canvas.style.cursor = "default";
      this.hasLongPressed = false;
    };

    const handlePointerMove = (event) => {
      if (this.pointers.has(event.pointerId)) {
        this.pointers.set(event.pointerId, {
          clientX: event.clientX * dpr,
          clientY: event.clientY * dpr,
        });
      }
      if (this.longPressTimer && this.pointers.size === 1) {
        const pointer = Array.from(this.pointers.values())[0];
        if (Math.abs(pointer.clientX - this.lastMouseX) > C.DRAG_THRESHOLD * dpr) {
          clearTimeout(this.longPressTimer);
          this.longPressTimer = null;
        }
      }
      if (this.pointers.size === 1 && !this.hasLongPressed) {
        this.isDragging = true;
        const pointer = Array.from(this.pointers.values())[0];
        const deltaX = pointer.clientX - this.lastMouseX;
        this.lastMouseX = pointer.clientX;
        this.config.transX += deltaX;
        this.constrainTranslation();
        this.hoverData = null;
        this.draw();
      } else if (this.pointers.size === 2) {
        const pointers = Array.from(this.pointers.values());
        const currentDistance = this.getDistance(pointers[0], pointers[1]);
        const scale = currentDistance / this.initialPinchDistance;
        const centerX = (pointers[0].clientX + pointers[1].clientX) / 2;
        const rect = this.canvas.getBoundingClientRect();
        const canvasCenterX = centerX - rect.left * dpr;
        this.config.scale = Math.max(C.SCALE_MIN, Math.min(C.SCALE_MAX, this.initialScale * scale));
        this.config.transX = canvasCenterX - (canvasCenterX - this.initialTransX) * scale;
        this.constrainTranslation();
        this.hoverData = null;
        this.draw();
      }
      if (this.pointers.size === 1 && this.hasLongPressed && !this.isDragging) {
        const rect = this.canvas.getBoundingClientRect();
        this.mouseX = (event.clientX - rect.left) * dpr;
        this.mouseY = (event.clientY - rect.top) * dpr;
        this.handleHover();
      }
    };

    this._addListener(this.canvas, "pointerdown", handlePointerDown);
    this._addListener(window, "pointerup", handlePointerUp);
    this._addListener(window, "pointermove", handlePointerMove);
    this._addListener(this.canvas, "click", (event) => {
      if (!this.legendPositions) return;
      const rect = this.canvas.getBoundingClientRect();
      const x = (event.clientX - rect.left) * dpr;
      const y = (event.clientY - rect.top) * dpr;
      for (const legend of this.legendPositions) {
        if (
          x >= legend.x &&
          x <= legend.x + legend.width &&
          y >= legend.y - 10 * dpr &&
          y <= legend.y + 10 * dpr
        ) {
          if (legend.handler) legend.handler(legend.key);
          break;
        }
      }
    });
  }

  handleHover() {
    this.hoverData = null;
    const { start, end } = this.dataRangeIndices;
    const { spacing, transX, scale } = this.config;
    const { x } = this.chartArea;
    const density = spacing * scale;
    const rawIndex = Math.round((this.mouseX - x - transX) / density);
    const clampedIndex = Math.max(start, Math.min(end, rawIndex));
    const pointX = this.calcDatumIndex(clampedIndex);
    if (Math.abs(this.mouseX - pointX) <= C.HOVER_THRESHOLD * this.dpr) {
      this.hoverData = { dataIndex: clampedIndex };
    }
    this.draw();
  }

  drawHoverData(collectHoverDataPoints, labels) {
    if (!this.hoverData) return;
    const { dataIndex } = this.hoverData;
    const dpr = this.dpr;
    const label = labels[dataIndex] || `数据${dataIndex + 1}`;
    const points = collectHoverDataPoints(dataIndex);
    if (points.length === 0) return;
    const x = this.mouseX;
    const y = this.mouseY - 10 * dpr;
    this.ctx.fillStyle = this.theme.bg;
    this.ctx.strokeStyle = this.theme.border;
    this.ctx.lineWidth = 1;
    const labelWidth = this.ctx.measureText(label).width;
    let maxSeriesWidth = 0;
    let maxValueWidth = 0;
    points.forEach((point) => {
      maxSeriesWidth = Math.max(maxSeriesWidth, this.ctx.measureText(point.seriesName).width);
      maxValueWidth = Math.max(maxValueWidth, this.ctx.measureText(point.value).width);
    });
    const padding = 8 * dpr;
    const boxWidth = Math.max(labelWidth, maxSeriesWidth + maxValueWidth + 20 * dpr) + padding * 2;
    const boxHeight = padding + 20 * dpr + points.length * 20 * dpr + padding;
    let tooltipX = x;
    let tooltipY = y - boxHeight;
    if (tooltipX - boxWidth / 2 < 0) {
      tooltipX = boxWidth / 2;
    } else if (tooltipX + boxWidth / 2 > this.canvas.width) {
      tooltipX = this.canvas.width - boxWidth / 2;
    }
    if (tooltipY < 0) {
      tooltipY = y + 20 * dpr;
    }
    this.ctx.fillRect(tooltipX - boxWidth / 2, tooltipY, boxWidth, boxHeight);
    this.ctx.strokeRect(tooltipX - boxWidth / 2, tooltipY, boxWidth, boxHeight);
    this.ctx.fillStyle = this.theme.text;
    this.ctx.textAlign = "center";
    this.ctx.textBaseline = "middle";
    this.ctx.fillText(label, tooltipX, tooltipY + padding + 10 * dpr);
    points.forEach((point, index) => {
      const yPos = tooltipY + padding + 20 * dpr + index * 20 * dpr + 10 * dpr;
      this.ctx.fillStyle = point.color;
      this.ctx.fillRect(tooltipX - boxWidth / 2 + padding, yPos - 6 * dpr, 12 * dpr, 12 * dpr);
      this.ctx.fillStyle = this.theme.text;
      this.ctx.textAlign = "left";
      this.ctx.fillText(point.seriesName, tooltipX - boxWidth / 2 + padding + 18 * dpr, yPos);
      this.ctx.textAlign = "right";
      this.ctx.fillText(point.value, tooltipX + boxWidth / 2 - padding, yPos);
    });
  }

  drawLegendColorBox(x, y, width, height, fillStyle) {
    this.ctx.fillStyle = fillStyle;
    this.ctx.fillRect(x, y, width, height);
  }

  drawLegendBorder(x, y, width, height, strokeStyle = this.theme.textPlaceholder) {
    this.ctx.strokeStyle = strokeStyle;
    this.ctx.strokeRect(x, y, width, height);
  }

  drawLegendLine(x1, y1, x2, y2, strokeStyle, lineWidth = 1) {
    this.ctx.strokeStyle = strokeStyle;
    this.ctx.lineWidth = lineWidth * this.dpr;
    this.ctx.beginPath();
    this.ctx.moveTo(x1, y1);
    this.ctx.lineTo(x2, y2);
    this.ctx.stroke();
  }

  drawLegendCircle(x, y, radius, fillStyle, strokeStyle = null) {
    this.ctx.beginPath();
    if (fillStyle) {
      this.ctx.fillStyle = fillStyle;
      this.ctx.arc(x, y, radius, 0, Math.PI * 2);
      this.ctx.fill();
    }
    if (strokeStyle) {
      this.ctx.strokeStyle = strokeStyle;
      this.ctx.arc(x, y, radius, 0, Math.PI * 2);
      this.ctx.stroke();
    }
  }

  drawTitle(title, x, y, fillStyle = this.theme.text) {
    if (!title) return;
    this.ctx.fillStyle = fillStyle;
    this.ctx.textAlign = "center";
    this.ctx.fillText(title, x, y);
  }

  setClipArea(x, y, width, height) {
    this.ctx.save();
    this.ctx.beginPath();
    this.ctx.rect(x - C.AXIS_MARGIN * this.dpr, y, width + C.AXIS_MARGIN * 2 * this.dpr, height);
    this.ctx.clip();
  }

  restoreClipArea() {
    this.ctx.restore();
  }
}