import ChartBase from "./ChartBase.js";

export default class LineChart extends ChartBase {
  constructor(canvas, config) {
    super(canvas, config);
  }

  init() {
    this.calcPositions();
    this._precomputeAxisMaps();
    this.initTransX();
    this.draw();
    this.setupEventListeners();
  }

  _eachVisibleAxis(callback) {
    Object.entries(this.config.yAxis).forEach(([side, arr]) => {
      arr.filter((axis) => axis.visible).forEach((axis, index) => {
        callback(side, axis, index);
      });
    });
  }

  _forEachDatum(series, cb) {
    const data = this.config.data || [];
    const { start, end } = this.dataRangeIndices;
    for (let i = start; i <= end; i++) {
      const datum = data[i];
      if (datum == null) continue;
      const value = datum[series.prop];
      if (value == null) continue;
      cb(i, value, this.calcDatumIndex(i));
    }
  }

  _precomputeAxisMaps() {
    const seriesList = this.config.series || [];
    this._axisSeriesMap = {};
    seriesList.forEach((series, idx) => {
      if (!series.visible) return;
      const key = `${series.yAxis}_${series.yAxisIndex || 0}`;
      if (!this._axisSeriesMap[key]) this._axisSeriesMap[key] = [];
      this._axisSeriesMap[key].push(series);
    });
    this._formattersByKey = {};
    Object.entries(this.config.yAxis || {}).forEach(([side, arr]) => {
      arr.filter((i) => i.formatter).forEach((axis, idx) => {
        const key = `${side}_${idx}`;
        if (axis.formatter) this._formattersByKey[key] = axis.formatter;
      });
    });
  }

  calcPositions() {
    const { width, height } = this.canvas;
    let xs = 0;
    let xe = 0;
    let ys = 0;
    let ye = 0;
    if (this.config.title) ys += 50 * this.dpr;
    ys += 20 * this.dpr;
    ye += 40 * this.dpr;
    this._eachVisibleAxis((side, axis) => {
      if (side === "left") xs += (axis.width || 60) * this.dpr;
      else xe += (axis.width || 60) * this.dpr;
    });
    if (xs === 0) xs += 20 * this.dpr;
    if (xe === 0) xe += 20 * this.dpr;
    this.chartArea = {
      x: xs,
      y: ys,
      width: width - xe - xs,
      height: height - ye - ys,
    };
  }

  draw() {
    const dataLength = Math.max(this.config.data?.length, 0);
    this.dataRangeIndices = this.calcDataRangeIndices(dataLength);
    this.ctx.font = 12 * this.dpr + "px Arial";
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.resetCtxState();

    const yAxisRanges = {};
    this._eachVisibleAxis((side, axis, idx) => {
      yAxisRanges[`${side}_${idx}`] = this.calcAxisDataRange(side, idx);
    });

    this.drawGridlines();
    this.drawAxes();
    this.drawAxisLabels(yAxisRanges);

    const { x, y, width, height } = this.chartArea;
    super.setClipArea(x, y, width, height);

    this.config.series.forEach((series) => {
      if (!super.isLegendItemVisible(this.config.series.indexOf(series))) return;
      const axisKey = `${series.yAxis}_${series.yAxisIndex || 0}`;
      const ranges = yAxisRanges[axisKey];
      if (!ranges) return;
      const type = series.type || "line";
      if (type === "bar") this.drawBarChart(series, ranges);
      else if (type === "scatter") this.drawScatterSeries(series, ranges);
      else this.drawLineChart(series, ranges, type === "area" ? series.color + "80" : null);
    });

    super.restoreClipArea();
    this.drawLegend();
    this.drawTitle();
    if (this.hoverData) {
      this.drawHoverData(
        this.collectHoverDataPoints.bind(this),
        this.config.labels || []
      );
    }
  }

  calcAxisDataRange(side, index) {
    const seriesList = this._axisSeriesMap[`${side}_${index}`] || [];
    if (seriesList.length === 0) return { min: 0, max: 1 };
    const fields = seriesList.map((s) => s.prop);
    return super.calcDataRange(
      this.config.data || [],
      fields,
      this.dataRangeIndices
    );
  }

  drawGridlines() {
    const { y, height } = this.chartArea;
    super.drawHorizontalGridlines(y, height, 5);
    super.drawVerticalGridlines(
      (i) => this.calcDatumIndex(i),
      () => ({
        start: this.chartArea.y,
        end: this.chartArea.y + this.chartArea.height,
      })
    );
  }

  drawAxes() {
    const { x, y, width, height } = this.chartArea;
    const dpr = this.dpr;
    super.drawAxisLine(
      x - 25 * dpr, y + height,
      x + width + 25 * dpr, y + height
    );
    this._eachVisibleAxis((side, axis, index) => {
      const aw = axis.width || 60;
      const xi = x + index * aw + (side === "left" ? -25 * dpr : width + 25 * dpr);
      super.drawAxisLine(xi, y, xi, y + height);
    });
  }

  drawAxisLabels(yAxisRanges) {
    const { labels, scale, spacing } = this.config;
    const { x, y, width, height } = this.chartArea;
    const { start, end } = this.dataRangeIndices;
    const dpr = this.dpr;
    const pointPixel = spacing * scale;
    let labelStep = 1;
    if (labels && labels.length > 0) {
      this.ctx.font = 12 * dpr + "px Arial";
      const maxLabelWidth = labels.reduce((m, l) => Math.max(m, this.ctx.measureText(l || "").width), 0);
      labelStep = Math.max(1, Math.ceil((maxLabelWidth + 10 * dpr) / pointPixel));
    }
    for (let i = start; i <= end; i++) {
      if (i % labelStep === 0) {
        const xi = this.calcDatumIndex(i);
        super.drawAxisLabel(xi, y + height + 20 * dpr, labels[i] || "");
      }
    }
    this._eachVisibleAxis((side, axis, index) => {
      const axisKey = `${side}_${index}`;
      const { max, min } = yAxisRanges[axisKey];
      const step = (max - min) / 5;
      const unit = axis.unit || "";
      const aw = axis.width || 60;
      const formatter = axis.formatter;
      for (let i = 0; i <= 5; i++) {
        const text = (formatter ? formatter(min + i * step) : (min + i * step).toFixed(1)) + unit;
        const xi = x + index * aw + (side === "left" ? -30 * dpr : width + 30 * dpr);
        super.drawAxisLabel(xi, y + height - (i * height) / 5 + 4 * dpr, text, side === "left" ? "right" : "left");
      }
    });
  }

  drawBarChart(series, range) {
    const { spacing, scale } = this.config;
    const { min, max } = range;
    const { y, height } = this.chartArea;
    const wi = Math.max(5 * this.dpr, Math.min(50 * this.dpr, spacing * scale * 0.6));
    this.ctx.fillStyle = series.color;
    this._forEachDatum(series, (i, value, xi) => {
      const hi = ((value - min) / (max - min)) * height;
      this.ctx.fillRect(xi - wi / 2, y + height - hi, wi, hi);
    });
  }

  drawLineChart(series, range, fillColor) {
    const { y, height } = this.chartArea;
    const dpr = this.dpr;
    this.ctx.beginPath();
    if (fillColor) this.ctx.fillStyle = fillColor;
    this.ctx.strokeStyle = series.color;
    this.ctx.lineWidth = 1 * dpr;
    let firstPoint = true;
    let lastX = 0;
    this._forEachDatum(series, (i, value, xi) => {
      const yi = super._toY(value, range, y, height);
      if (firstPoint) {
        if (fillColor) this.ctx.moveTo(xi, y + height);
        else this.ctx.moveTo(xi, yi);
        firstPoint = false;
      } else {
        this.ctx.lineTo(xi, yi);
      }
      lastX = xi;
    });
    if (firstPoint) return;
    if (fillColor) {
      this.ctx.lineTo(lastX, y + height);
      this.ctx.closePath();
      this.ctx.fill();
    }
    this.ctx.stroke();
  }

  drawScatterSeries(series, range) {
    const { y, height } = this.chartArea;
    const markerSize = (series.markerSize || 12) * this.dpr;
    this.ctx.fillStyle = series.color;
    this.ctx.strokeStyle = this.theme.bg;
    this.ctx.lineWidth = 1.5 * this.dpr;
    this._forEachDatum(series, (i, value, xi) => {
      const yi = super._toY(value, range, y, height);
      this.drawMarker(xi, yi, series.marker || "circle", markerSize);
    });
  }

  drawMarker(x, y, type, size) {
    this.ctx.beginPath();
    if (type === "triangleUp") {
      this.ctx.moveTo(x, y - size * 0.6);
      this.ctx.lineTo(x - size * 0.7, y + size * 0.4);
      this.ctx.lineTo(x + size * 0.7, y + size * 0.4);
      this.ctx.closePath();
    } else if (type === "triangleDown") {
      this.ctx.moveTo(x, y + size * 0.6);
      this.ctx.lineTo(x - size * 0.7, y - size * 0.4);
      this.ctx.lineTo(x + size * 0.7, y - size * 0.4);
      this.ctx.closePath();
    } else if (type === "square") {
      this.ctx.rect(x - size * 0.5, y - size * 0.5, size, size);
    } else {
      this.ctx.arc(x, y, size * 0.3, 0, Math.PI * 2);
    }
    this.ctx.fill();
    this.ctx.stroke();
  }

  _drawLegendMarker(series, x, y, dpr) {
    const size = 6 * dpr;
    const color = super.isLegendItemVisible(series._idx) ? series.color : this.theme.textPlaceholder;
    this.ctx.fillStyle = color;
    this.ctx.strokeStyle = super.isLegendItemVisible(series._idx) ? "#fff" : this.theme.textPlaceholder;
    this.ctx.lineWidth = 1 * dpr;
    this.ctx.beginPath();
    if (series.marker === "triangleDown") {
      this.ctx.moveTo(x, y + size * 0.6);
      this.ctx.lineTo(x - size * 0.7, y - size * 0.4);
      this.ctx.lineTo(x + size * 0.7, y - size * 0.4);
      this.ctx.closePath();
    } else if (series.marker === "triangleUp") {
      this.ctx.moveTo(x, y - size * 0.6);
      this.ctx.lineTo(x - size * 0.7, y + size * 0.4);
      this.ctx.lineTo(x + size * 0.7, y + size * 0.4);
      this.ctx.closePath();
    } else if (series.marker === "square") {
      this.ctx.rect(x - size * 0.5, y - size * 0.5, size, size);
    } else {
      this.ctx.arc(x, y, size * 0.5, 0, Math.PI * 2);
    }
    this.ctx.fill();
    this.ctx.stroke();
  }

  drawTitle() {
    const { title } = this.config;
    if (!title) return;
    super.drawTitle(
      title,
      this.canvas.width / 2,
      ((this.config.paddingTop || 0) + 20) * this.dpr
    );
  }

  getLegendItems() {
    const dpr = this.dpr;
    const legendX = (this.config.paddingLeft || 0) * dpr;
    const legendY = (this.config.title ? 50 : 10) * dpr;
    const legendItems = [];
    (this.config.series || []).forEach((series, index) => {
      series._idx = index;
      const visible = super.isLegendItemVisible(index);
      legendItems.push({
        key: index,
        name: series.name,
        x: legendX + index * 80 * dpr,
        y: legendY,
        visible,
        drawIcon: (itemX, itemY) => {
          const ix = itemX, iy = itemY - 6 * dpr;
          const iconW = 10 * dpr;
          if (series.type === "scatter") {
            this._drawLegendMarker(series, ix + iconW / 2, itemY, dpr);
          } else if (series.type === "bar") {
            if (visible) super.drawLegendColorBox(ix, iy, iconW, iconW, series.color);
            else super.drawLegendBorder(ix, iy, iconW, iconW);
          } else if (series.type === "area") {
            if (visible) {
              super.drawLegendColorBox(ix, iy, iconW, iconW, series.color + "80");
              super.drawLegendBorder(ix, iy, iconW, iconW, series.color);
            } else {
              super.drawLegendBorder(ix, iy, iconW, iconW);
            }
          } else {
            const lineColor = visible ? series.color : this.theme.textPlaceholder;
            super.drawLegendLine(ix, itemY, ix + iconW, itemY, lineColor, 2);
            if (visible) {
              super.drawLegendCircle(ix + iconW / 2, itemY, 2 * dpr, series.color);
            } else {
              super.drawLegendCircle(ix + iconW / 2, itemY, 2 * dpr, null, this.theme.textPlaceholder);
            }
          }
        },
      });
    });
    return legendItems;
  }

  collectHoverDataPoints(index) {
    const points = [];
    const data = this.config.data || [];
    const datum = data[index];
    if (!datum) return points;
    this.config.series.forEach((series, idx) => {
      if (!super.isLegendItemVisible(idx)) return;
      const value = datum[series.prop];
      if (value == null) return;
      const axisKey = `${series.yAxis}_${series.yAxisIndex || 0}`;
      const formatter = this._formattersByKey[axisKey];
      points.push({
        seriesName: series.name,
        value: formatter ? formatter(value) : value,
        color: series.color,
      });
    });
    return points;
  }
}