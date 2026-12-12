import ChartBase from "./ChartBase.js";

const DEFAULT_COLORS = {
  rising: "#ff0000",
  falling: "#00ff00",
  amount: "#0000ff",
};

export default class KlineChart extends ChartBase {
  constructor(canvas, config) {
    super(canvas, config);
    this.config.colors = {
      ...DEFAULT_COLORS,
      ...(config.colors || {}),
      share: this.theme.textPlaceholder,
      axis: this.theme.text,
      grid: this.theme.grid,
      hidden: this.theme.textPlaceholder,
    };
    config.maList?.forEach((i) => {
      this.config.colors[i.key] = i.color;
    });
  }

  refreshTheme() {
    super.refreshTheme();
    this.config.colors.share = this.theme.textPlaceholder;
    this.config.colors.axis = this.theme.text;
    this.config.colors.grid = this.theme.grid;
    this.config.colors.hidden = this.theme.textPlaceholder;
  }

  init() {
    this.calcPositions();
    this.initTransX();
    this.draw();
    this.setupEventListeners();
  }

  _collectCommonIndicators(datum) {
    const fmts = this.config.formatter || {};
    const colors = this.config.colors;
    const upColor = colors.rising;
    const dnColor = colors.falling;
    const axisColor = colors.axis;
    const items = [];

    this.config.maList?.forEach((ma) => {
      if (!super.isLegendItemVisible(ma.key)) return;
      const val = datum[ma.key];
      items.push({
        name: ma.name,
        value: val != null ? (fmts.kline ? fmts.kline(val) : val.toFixed(3)) : "",
        color: colors[ma.key] || "#0000ff",
        row: 2,
      });
    });

    if (super.isLegendItemVisible("share")) {
      const v = datum.share;
      items.push({
        name: "量",
        value: v != null ? (fmts.share ? fmts.share(v) : v) : "",
        color: colors.share,
        row: 2,
      });
    }

    if (super.isLegendItemVisible("amount")) {
      const v = datum.amount;
      items.push({
        name: "额",
        value: v != null ? (fmts.amount ? fmts.amount(v) : v) : "",
        color: colors.amount,
        row: 2,
      });
    }

    {
      let v = "";
      let color = axisColor;
      if (datum.change_pct != null) {
        v = fmts.change
          ? fmts.change(datum.change_pct)
          : (Number(datum.change_pct) >= 0 ? "+" : "") +
            datum.change_pct.toFixed(2) +
            "%";
        color = Number(datum.change_pct) >= 0 ? upColor : dnColor;
      }
      items.push({ name: "涨幅", value: v, color, bold: true, row: 1 });
    }

    {
      let v = "";
      if (datum.amplitude_pct != null) {
        v = fmts.amplitude
          ? fmts.amplitude(datum.amplitude_pct)
          : datum.amplitude_pct.toFixed(2) + "%";
      }
      items.push({ name: "振幅", value: v, color: axisColor, row: 1 });
    }

    return items;
  }

  calcPositions() {
    const { width, height } = this.canvas;
    this.infoBarHeight = 50 * this.dpr;
    const titleHeight = this.config.title ? 40 * this.dpr : 0;
    const ys = titleHeight + this.infoBarHeight + 10 * this.dpr;
    const ye = 50 * this.dpr;
    const xs = 100 * this.dpr;
    const xe = 100 * this.dpr;

    const chartHeight = height - ye - ys;
    const klineHeight = chartHeight * 0.7;
    const shareHeight = chartHeight * 0.3;
    const gap = 20 * this.dpr;

    this.chartArea = {
      x: xs,
      ky: ys,
      vy: ys + klineHeight + gap,
      width: width - xe - xs,
      kHeight: klineHeight,
      vHeight: shareHeight,
      infoBarY: titleHeight,
    };
  }

  draw() {
    this.dataRangeIndices = this.calcDataRangeIndices(
      this.config.data?.length || 0
    );
    this.ctx.font = 12 * this.dpr + "px Arial";
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.resetCtxState();
    const yAxisRanges = this.calculateYAxisRanges();
    this.drawGridlines();
    this.drawAxes();
    this.drawAxisLabels(yAxisRanges);
    const { x, ky, width, kHeight } = this.chartArea;
    const { vy, vHeight } = this.chartArea;
    super.setClipArea(x, ky, width, kHeight);
    this.drawKLineArea(yAxisRanges);
    super.restoreClipArea();

    super.setClipArea(x, vy, width, vHeight);
    this.drawVolumeArea(yAxisRanges);
    super.restoreClipArea();

    this.drawHoverCrosshair();
    this.drawLegend();
    this.drawTitle();
    this.drawInfoBar();
  }

  drawKLineArea(yAxisRanges) {
    if (!(this.config.data?.length > 0)) return;
    if (super.isLegendItemVisible("kline")) {
      this.drawKlineChart(yAxisRanges["kline"]);
    }
    this.config.maList?.forEach((config) => {
      if (super.isLegendItemVisible(config.key)) {
        const color = this.config.colors[config.key] || "#000000";
        this.drawMALine(yAxisRanges["kline"], color, config.key);
      }
    });
  }

  drawVolumeArea(yAxisRanges) {
    if (!(this.config.data?.length > 0)) return;
    if (super.isLegendItemVisible("share")) {
      this.drawVolumeChart(yAxisRanges, "share");
    }
    if (super.isLegendItemVisible("amount")) {
      this.drawVolumeChart(yAxisRanges, "amount");
    }
  }

  calculateYAxisRanges() {
    const prices = ["open", "high", "low", "latest"];
    if (this.config.maList) {
      prices.push(...this.config.maList.map((item) => item.key));
    }
    return {
      kline: this.calcDataRange(
        this.config.data || [],
        prices,
        this.dataRangeIndices
      ),
      share: this.calcDataRange(
        this.config.data || [],
        ["share"],
        this.dataRangeIndices
      ),
      amount: this.calcDataRange(
        this.config.data || [],
        ["amount"],
        this.dataRangeIndices
      ),
    };
  }

  drawGridlines() {
    const { ky, vy, kHeight, vHeight } = this.chartArea;
    super.drawHorizontalGridlines(ky, kHeight, 5, this.config.colors.grid);
    super.drawHorizontalGridlines(vy, vHeight, 3, this.config.colors.grid);
    super.drawVerticalGridlines(
      (i) => this.calcDatumIndex(i),
      () => ({
        start: this.chartArea.ky,
        end: this.chartArea.ky + this.chartArea.kHeight,
      }),
      this.config.colors.grid
    );
    super.drawVerticalGridlines(
      (i) => this.calcDatumIndex(i),
      () => ({
        start: this.chartArea.vy,
        end: this.chartArea.vy + this.chartArea.vHeight,
      }),
      this.config.colors.grid
    );
  }

  drawAxes() {
    this.drawXAxis();
    this.drawYAxes();
  }

  drawXAxis() {
    const { x, vy, vHeight, width } = this.chartArea;
    super.drawAxisLine(
      x - 25 * this.dpr,
      vy + vHeight,
      x + width + 25 * this.dpr,
      vy + vHeight
    );
  }

  drawYAxes() {
    const { x, ky, vy, width, kHeight, vHeight } = this.chartArea;
    const lx = x - 25 * this.dpr;
    const rx = x + width + 25 * this.dpr;
    super.drawAxisLine(lx, ky, lx, ky + kHeight);
    super.drawAxisLine(rx, ky, rx, ky + kHeight);
    super.drawAxisLine(lx, vy, lx, vy + vHeight);
    super.drawAxisLine(rx, vy, rx, vy + vHeight);
  }

  drawAxisLabels(yAxisRanges) {
    this.drawXAxisLabels();
    this.drawYAxisLabels(yAxisRanges);
  }

  drawXAxisLabels() {
    const { scale } = this.config;
    const { start, end } = this.dataRangeIndices;
    const { vy, vHeight } = this.chartArea;
    const labels = this.config.labels || [];
    for (let i = start; i <= end; i++) {
      if (i % Math.max(1, Math.floor((5 * this.dpr) / scale)) === 0) {
        const xi = this.calcDatumIndex(i);
        const yi = vy + vHeight + 20 * this.dpr;
        super.drawAxisLabel(xi, yi, labels[i] || `数据${i + 1}`);
      }
    }
  }

  _drawYTicks(range, count, formatter, areaY, areaH) {
    const { x, width } = this.chartArea;
    const color = this.config.colors.axis;
    const { max, min } = range;
    const step = (max - min) / count;
    const lx = x - 30 * this.dpr;
    const rx = x + width + 30 * this.dpr;
    for (let i = 0; i <= count; i++) {
      const v = min + i * step;
      const text = formatter ? formatter(v) : v.toFixed(3);
      const yi = areaY + areaH - (i * areaH) / count + 4 * this.dpr;
      super.drawAxisLabel(lx, yi, text, "right", color);
      super.drawAxisLabel(rx, yi, text, "left", color);
    }
  }

  drawYAxisLabels(yAxisRanges) {
    this._drawYTicks(
      yAxisRanges["kline"],
      5,
      this.config.formatter?.kline,
      this.chartArea.ky,
      this.chartArea.kHeight
    );
    const { x, ky, vy, width, kHeight, vHeight } = this.chartArea;
    const color = this.config.colors.axis;
    const { max: sMax, min: sMin } = yAxisRanges["share"];
    const { max: aMax, min: aMin } = yAxisRanges["amount"];
    const sf = this.config.formatter?.share;
    const af = this.config.formatter?.amount;
    const lx = x - 30 * this.dpr;
    const rx = x + width + 30 * this.dpr;
    const sStep = (sMax - sMin) / 3;
    const aStep = (aMax - aMin) / 3;
    for (let i = 0; i <= 3; i++) {
      const sText = sf ? sf(sMin + i * sStep) : Math.round(sMin + i * sStep);
      const aText = af ? af(aMin + i * aStep) : Math.round(aMin + i * aStep);
      const yi = vy + vHeight - (i * vHeight) / 3 + 4 * this.dpr;
      super.drawAxisLabel(lx, yi, sText, "right", color);
      super.drawAxisLabel(rx, yi, aText, "left", color);
    }
  }

  drawKlineChart(yAxisRange) {
    const { spacing, scale } = this.config;
    const klineData = this.config.data;
    const { min, max } = yAxisRange;
    const { start, end } = this.dataRangeIndices;
    const { ky, kHeight } = this.chartArea;
    const range = { min, max };
    const candleWidth = Math.max(
      1,
      Math.min(10 * this.dpr, spacing * scale * 0.8)
    );

    for (let i = start; i <= end; i++) {
      const datum = klineData[i];
      if (!datum) continue;
      const { open, high, low, latest } = datum;
      const xi = this.calcDatumIndex(i);
      const candleX = xi - candleWidth / 2;
      const openY = this._toY(open, range, ky, kHeight);
      const latestY = this._toY(latest, range, ky, kHeight);
      const highY = this._toY(high, range, ky, kHeight);
      const lowY = this._toY(low, range, ky, kHeight);
      this.ctx.beginPath();
      const color = this.config.colors[latest >= open ? "rising" : "falling"];
      this.ctx.strokeStyle = color;
      this.ctx.lineWidth = 1 * this.dpr;
      this.ctx.moveTo(xi, highY);
      this.ctx.lineTo(xi, lowY);
      this.ctx.stroke();
      const rectHeight = Math.abs(latestY - openY);
      const rectY = Math.min(openY, latestY);
      if (rectHeight < 1) {
        this.ctx.beginPath();
        this.ctx.strokeStyle = color;
        this.ctx.lineWidth = 1 * this.dpr;
        this.ctx.moveTo(candleX, rectY);
        this.ctx.lineTo(candleX + candleWidth, rectY);
        this.ctx.stroke();
      } else {
        this.ctx.fillStyle = color;
        this.ctx.fillRect(candleX, rectY, candleWidth, rectHeight);
      }
    }
  }

  drawMALine(yAxisRange, color, maType) {
    const klineData = this.config.data;
    const { min, max } = yAxisRange;
    const { start, end } = this.dataRangeIndices;
    const { ky, kHeight } = this.chartArea;
    const range = { min, max };
    this.ctx.beginPath();
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = 1 * this.dpr;
    let firstPoint = true;
    for (let i = start; i <= end; i++) {
      const datum = klineData[i];
      const value = datum?.[maType];
      if (value == null) continue;
      const xi = this.calcDatumIndex(i);
      const yi = this._toY(value, range, ky, kHeight);
      if (firstPoint) {
        this.ctx.moveTo(xi, yi);
        firstPoint = false;
      } else {
        this.ctx.lineTo(xi, yi);
      }
    }
    this.ctx.stroke();
  }

  drawVolumeChart(yAxisRanges, type) {
    const { spacing, scale } = this.config;
    const klineData = this.config.data;
    const { min, max } = yAxisRanges[type];
    const { start, end } = this.dataRangeIndices;
    const { vy, vHeight } = this.chartArea;
    const barWidth = Math.max(
      1 * this.dpr,
      Math.min(10 * this.dpr, spacing * scale * 0.4)
    );
    for (let i = start; i <= end; i++) {
      const datum = klineData[i];
      if (!datum) continue;
      const value = datum[type];
      if (value == null) continue;
      const xi = this.calcDatumIndex(i);
      const barX =
        xi + (type === "share" ? -barWidth - 2 * this.dpr : 2 * this.dpr);
      const barHeight = ((value - min) / (max - min)) * vHeight;
      const barY = vy + vHeight - barHeight;
      if (type === "share") {
        this.ctx.fillStyle =
          this.config.colors[datum.latest >= datum.open ? "rising" : "falling"];
      } else {
        this.ctx.fillStyle = this.config.colors.amount;
      }
      this.ctx.fillRect(barX, barY, barWidth, barHeight);
    }
  }

  drawTitle() {
    if (!this.config.title) return;
    super.drawTitle(
      this.config.title,
      this.canvas.width / 2,
      30 * this.dpr,
      this.config.colors.axis
    );
  }

  drawHoverCrosshair() {
    if (!this.hoverData) return;
    const { dataIndex } = this.hoverData;
    const { ky, kHeight, vy, vHeight } = this.chartArea;
    const xi = this.calcDatumIndex(dataIndex);
    this.ctx.beginPath();
    this.ctx.strokeStyle = this.config.colors.axis;
    this.ctx.globalAlpha = 0.4;
    this.ctx.lineWidth = 1 * this.dpr;
    this.ctx.setLineDash([4 * this.dpr, 4 * this.dpr]);
    this.ctx.moveTo(xi, ky);
    this.ctx.lineTo(xi, vy + vHeight);
    this.ctx.stroke();
    this.ctx.setLineDash([]);
    this.ctx.globalAlpha = 1;
  }

  drawInfoBar() {
    const data = this.config.data || [];
    if (data.length === 0) return;

    const index = this.hoverData ? this.hoverData.dataIndex : data.length - 1;
    const datum = data[index];
    if (!datum) return;

    const labels = this.config.labels || [];
    const label = labels[index] || `数据${index + 1}`;
    const fmts = this.config.formatter || {};
    const colors = this.config.colors;
    const isUp = datum.latest >= datum.open;
    const upColor = colors.rising;
    const dnColor = colors.falling;
    const axisColor = colors.axis;

    const row1Y = this.chartArea.infoBarY + this.infoBarHeight * 0.32;
    const row2Y = this.chartArea.infoBarY + this.infoBarHeight * 0.68;
    const itemWidth = 90 * this.dpr;
    const cellGap = 10 * this.dpr;
    const rowWidth = this.canvas.width;

    const row1 = [];
    const row2 = [];

    const cell = (row, tag, val, valColor, tagBold, valBold) => {
      row.push({ tag, val, valColor, tagBold: !!tagBold, valBold: !!valBold });
    };

    cell(row1, label, null, null, true);
    cell(row1, "开", fmts.kline ? fmts.kline(datum.open) : datum.open, isUp ? upColor : dnColor);
    cell(row1, "高", fmts.kline ? fmts.kline(datum.high) : datum.high, upColor);
    cell(row1, "低", fmts.kline ? fmts.kline(datum.low) : datum.low, dnColor);
    cell(row1, "收", fmts.kline ? fmts.kline(datum.latest) : datum.latest, isUp ? upColor : dnColor);

    const commonIndicators = this._collectCommonIndicators(datum);
    commonIndicators.forEach((ind) => {
      cell(ind.row === 1 ? row1 : row2, ind.name, ind.value, ind.color, false, ind.bold);
    });

    this.ctx.textAlign = "left";
    this.ctx.textBaseline = "middle";

    const maxCols = Math.max(row1.length, row2.length);
    const gridWidth = maxCols * itemWidth + (maxCols - 1) * cellGap;
    const startX = Math.max(0, (rowWidth - gridWidth) / 2);
    const colXs = Array.from(
      { length: maxCols },
      (_, i) => startX + i * (itemWidth + cellGap)
    );

    const drawRow = (cells, rowY) => {
      cells.forEach((c, i) => {
        const cursorX = colXs[i];
        if (c.tag) {
          this.ctx.fillStyle = axisColor;
          this.ctx.font = c.tagBold
            ? `bold ${12 * this.dpr}px Arial`
            : `${12 * this.dpr}px Arial`;
          this.ctx.fillText(c.tag, cursorX, rowY);
        }
        if (c.val) {
          this.ctx.fillStyle = c.valColor || axisColor;
          this.ctx.font = c.valBold
            ? `bold ${12 * this.dpr}px Arial`
            : `${12 * this.dpr}px Arial`;
          this.ctx.fillText(
            c.val,
            cursorX + itemWidth - this.ctx.measureText(c.val).width,
            rowY
          );
        }
      });
    };

    drawRow(row1, row1Y);
    drawRow(row2, row2Y);
  }

  getLegendItems() {
    if (!(this.config.data?.length > 0)) return [];
    const legendX = 60 * this.dpr;
    const legendY = this.chartArea.infoBarY + this.infoBarHeight;
    const legendItems = [];

    const drawIconDouble = (drawVisible) => (x, y) => {
      const yOff = y - 6 * this.dpr;
      if (drawVisible) {
        this.drawLegendColorBox(x, yOff, 5 * this.dpr, 10 * this.dpr, this.config.colors.rising);
        this.drawLegendColorBox(x + 5 * this.dpr, yOff, 5 * this.dpr, 10 * this.dpr, this.config.colors.falling);
      } else {
        for (const dx of [0, 5]) {
          this.drawLegendBorder(x + dx * this.dpr, yOff, 5 * this.dpr, 10 * this.dpr, this.config.colors.hidden);
        }
      }
    };

    legendItems.push({
      key: "kline",
      name: "K线图",
      x: legendX,
      y: legendY,
      visible: super.isLegendItemVisible("kline"),
      drawIcon: drawIconDouble(super.isLegendItemVisible("kline")),
    });

    this.config.maList?.forEach((config, index) => {
      legendItems.push({
        key: config.key,
        name: config.name,
        x: legendX + (index + 1) * 80 * this.dpr,
        y: legendY,
        visible: super.isLegendItemVisible(config.key),
        drawIcon: (itemX, itemY) => {
          const color = this.config.colors[config.key] || "#0000ff";
          this.drawLegendLine(itemX, itemY, itemX + 10 * this.dpr, itemY, color, 2);
          this.drawLegendCircle(itemX + 5 * this.dpr, itemY, 2 * this.dpr, color);
        },
      });
    });

    const maLength = this.config.maList?.length || 0;
    const colorBoxItems = [
      { key: "share", name: "交易量", color: this.config.colors.share },
      { key: "amount", name: "交易金额", color: this.config.colors.amount },
    ];
    colorBoxItems.forEach((item, offset) => {
      legendItems.push({
        key: item.key,
        name: item.name,
        x: legendX + (maLength + 1 + offset) * 80 * this.dpr,
        y: legendY,
        visible: super.isLegendItemVisible(item.key),
        drawIcon: (ix, iy) => {
          this.drawLegendColorBox(ix, iy - 6 * this.dpr, 10 * this.dpr, 10 * this.dpr, item.color);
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

    if (super.isLegendItemVisible("kline")) {
      const kf = this.config.formatter?.kline;
      points.push({ seriesName: "开盘价", value: kf ? kf(datum.open) : datum.open, color: this.config.colors.rising });
      points.push({ seriesName: "最高价", value: kf ? kf(datum.high) : datum.high, color: this.config.colors.rising });
      points.push({ seriesName: "最低价", value: kf ? kf(datum.low) : datum.low, color: this.config.colors.falling });
      points.push({ seriesName: "收盘价", value: kf ? kf(datum.latest) : datum.latest, color: this.config.colors.falling });
    }

    this._collectCommonIndicators(datum).forEach((ind) => {
      points.push({ seriesName: ind.name, value: ind.value, color: ind.color });
    });

    return points;
  }
}