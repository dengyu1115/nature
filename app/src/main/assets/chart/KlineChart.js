import ChartBase from "./ChartBase.js";

export default class KlineChart extends ChartBase {
  constructor(canvas, config) {
    super(canvas, config);
    this.config.colors = {
      rising: "#ff0000",
      falling: "#00ff00",
      share: this.theme.textPlaceholder,
      amount: "#0000ff",
      axis: this.theme.text,
      grid: this.theme.grid,
      hidden: this.theme.textPlaceholder,
    };
    config.maList.forEach((i) => {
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

  // 初始化图表
  init() {
    this.calcPositions();
    this.initTransX();
    this.draw();
    this.setupEventListeners();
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

  // 主绘制函数
  draw() {
    this.dataRangeIndices = this.calcDataRangeIndices(
      this.config.data?.length || 0
    );
    this.ctx.font = 12 * this.dpr + "px Arial";
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.resetCtxState();
    const yAxisRanges = this.calculateYAxisRanges();
    // 绘制各种图表元素
    this.drawGridlines();
    this.drawAxes();
    this.drawAxisLabels(yAxisRanges);
    // 设置裁剪区域，确保图形不超出坐标轴范围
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

  // 绘制K线图区域
  drawKLineArea(yAxisRanges) {
    if (!(this.config.data?.length > 0)) return;
    if (super.isLegendItemVisible("kline")) {
      this.drawKlineChart(yAxisRanges["kline"]);
    }
    // 绘制均线
    this.config.maList?.forEach((config) => {
      if (super.isLegendItemVisible(config.key)) {
        const color = this.config.colors[config.key] || "#000000";
        this.drawMALine(yAxisRanges["kline"], color, config.key);
      }
    });
  }

  // 绘制交易量区域
  drawVolumeArea(yAxisRanges) {
    if (!(this.config.data?.length > 0)) return;
    if (super.isLegendItemVisible("share")) {
      this.drawVolumeChart(yAxisRanges, "share");
    }
    if (super.isLegendItemVisible("amount")) {
      this.drawVolumeChart(yAxisRanges, "amount");
    }
  }

  // 计算所有Y轴范围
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

  // 绘制网格线
  drawGridlines() {
    const { ky, vy, kHeight, vHeight } = this.chartArea;
    // 水平网格线
    super.drawHorizontalGridlines(ky, kHeight, 5, this.config.colors.grid);
    super.drawHorizontalGridlines(vy, vHeight, 3, this.config.colors.grid);
    // 垂直网格线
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

  // 绘制坐标轴
  drawAxes() {
    // X轴和Y轴
    this.drawXAxis();
    this.drawYAxes();
  }

  // 绘制X轴
  drawXAxis() {
    const { x, vy, vHeight, width } = this.chartArea;
    super.drawAxisLine(
      x - 25 * this.dpr,
      vy + vHeight,
      x + width + 25 * this.dpr,
      vy + vHeight
    );
  }

  // 绘制Y轴
  drawYAxes() {
    const { x, ky, vy, width, kHeight, vHeight } = this.chartArea;
    const lx = x - 25 * this.dpr;
    const rx = x + width + 25 * this.dpr;
    // K线图区域Y轴
    super.drawAxisLine(lx, ky, lx, ky + kHeight);
    super.drawAxisLine(rx, ky, rx, ky + kHeight);
    // 交易量区域Y轴
    super.drawAxisLine(lx, vy, lx, vy + vHeight);
    super.drawAxisLine(rx, vy, rx, vy + vHeight);
  }

  // 绘制坐标轴标签
  drawAxisLabels(yAxisRanges) {
    // X轴标签
    this.drawXAxisLabels();
    // Y轴标签
    this.drawYAxisLabels(yAxisRanges);
  }

  // 绘制X轴标签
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

  // 绘制Y轴标签
  drawYAxisLabels(yAxisRanges) {
    const { x, ky, vy, width, kHeight, vHeight } = this.chartArea;
    const color = this.config.colors.axis;
    const { max: kMax, min: kMin } = yAxisRanges["kline"];
    const kf = this.config.formatter?.kline;
    const kStep = (kMax - kMin) / 5;
    for (let i = 0; i <= 5; i++) {
      const text = kf ? kf(kMin + i * kStep) : (kMin + i * kStep).toFixed(3);
      const lx = x - 30 * this.dpr;
      const rx = x + width + 30 * this.dpr;
      const yi = ky + kHeight - (i * kHeight) / 5 + 4 * this.dpr;
      super.drawAxisLabel(lx, yi, text, "right", color);
      super.drawAxisLabel(rx, yi, text, "left", color);
    }
    const { max: sMax, min: sMin } = yAxisRanges["share"];
    const { max: aMax, min: aMin } = yAxisRanges["amount"];
    const sf = this.config.formatter?.share;
    const af = this.config.formatter?.amount;
    const sStep = (sMax - sMin) / 3;
    const aStep = (aMax - aMin) / 3;
    for (let i = 0; i <= 3; i++) {
      const sText = sf ? sf(sMin + i * sStep) : Math.round(sMin + i * sStep);
      const aText = af ? af(aMin + i * aStep) : Math.round(aMin + i * aStep);
      const lx = x - 30 * this.dpr;
      const rx = x + width + 30 * this.dpr;
      const yi = vy + vHeight - (i * vHeight) / 3 + 4 * this.dpr;
      super.drawAxisLabel(lx, yi, sText, "right", color);
      super.drawAxisLabel(rx, yi, aText, "left", color);
    }
  }

  // 绘制K线图
  drawKlineChart(yAxisRange) {
    const { spacing, scale } = this.config;
    const klineData = this.config.data;
    const { min, max } = yAxisRange;
    const { start, end } = this.dataRangeIndices;
    const { ky, kHeight } = this.chartArea;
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
      // 计算K线各值的Y坐标
      const openY = ky + kHeight - ((open - min) / (max - min)) * kHeight;
      const latestY = ky + kHeight - ((latest - min) / (max - min)) * kHeight;
      const highY = ky + kHeight - ((high - min) / (max - min)) * kHeight;
      const lowY = ky + kHeight - ((low - min) / (max - min)) * kHeight;
      // 绘制影线
      this.ctx.beginPath();
      const color = this.config.colors[latest >= open ? "rising" : "falling"];
      this.ctx.strokeStyle = color;
      this.ctx.lineWidth = 1 * this.dpr;
      this.ctx.moveTo(xi, highY);
      this.ctx.lineTo(xi, lowY);
      this.ctx.stroke();
      // 绘制实体
      const rectHeight = Math.abs(latestY - openY);
      const rectY = Math.min(openY, latestY);
      if (rectHeight < 1) {
        // 当实体高度小于1像素时，绘制一条线
        this.ctx.beginPath();
        this.ctx.strokeStyle = color;
        this.ctx.lineWidth = 1 * this.dpr;
        this.ctx.moveTo(candleX, rectY);
        this.ctx.lineTo(candleX + candleWidth, rectY);
        this.ctx.stroke();
      } else {
        // 绘制实体矩形
        this.ctx.fillStyle = color;
        this.ctx.fillRect(candleX, rectY, candleWidth, rectHeight);
      }
    }
  }

  // 绘制均线曲线
  drawMALine(yAxisRange, color, maType) {
    const klineData = this.config.data;
    const { min, max } = yAxisRange;
    const { start, end } = this.dataRangeIndices;
    const { ky, kHeight } = this.chartArea;
    this.ctx.beginPath();
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = 1 * this.dpr;
    let firstPoint = true;
    for (let i = start; i <= end; i++) {
      const datum = klineData[i];
      if (!datum || datum[maType] === undefined || datum[maType] === null) {
        continue;
      }
      const value = datum[maType];
      const xi = this.calcDatumIndex(i);
      const yi = ky + kHeight - ((value - min) / (max - min)) * kHeight;
      if (firstPoint) {
        this.ctx.moveTo(xi, yi);
        firstPoint = false;
      } else {
        this.ctx.lineTo(xi, yi);
      }
    }
    this.ctx.stroke();
  }

  // 绘制交易量柱状图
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
      const xi = this.calcDatumIndex(i);
      const value = datum[type];
      const barX =
        xi + (type === "share" ? -barWidth - 2 * this.dpr : 2 * this.dpr);
      const barHeight = ((value - min) / (max - min)) * vHeight;
      const barY = vy + vHeight - barHeight;
      if (type === "share") {
        // 根据K线涨跌确定交易量柱状图颜色
        this.ctx.fillStyle =
          this.config.colors[datum.latest >= datum.open ? "rising" : "falling"];
      } else {
        // 交易金额
        this.ctx.fillStyle = this.config.colors.amount;
      }
      this.ctx.fillRect(barX, barY, barWidth, barHeight);
    }
  }

  // 绘制标题
  drawTitle() {
    if (!this.config.title) return;
    super.drawTitle(
      this.config.title,
      this.canvas.width / 2,
      30 * this.dpr,
      this.config.colors.axis
    );
  }

  // 绘制hover十字线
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

  // 绘制hover信息栏
  drawInfoBar() {
    const data = this.config.data || [];
    if (data.length === 0) return;

    const index = this.hoverData ? this.hoverData.dataIndex : data.length - 1;
    const datum = data[index];
    if (!datum) return;

    const labels = this.config.labels || [];
    const label = labels[index] || `数据${index + 1}`;
    const kf = this.config.formatter?.kline;
    const sf = this.config.formatter?.share;
    const af = this.config.formatter?.amount;
    const cf = this.config.formatter?.change;
    const amf = this.config.formatter?.amplitude;

    const isUp = datum.latest >= datum.open;
    const upColor = this.config.colors.rising;
    const dnColor = this.config.colors.falling;
    const axisColor = this.config.colors.axis;

    const barX = this.chartArea.x;
    const barY = this.chartArea.infoBarY;
    const barH = this.infoBarHeight;
    const row1Y = barY + barH * 0.32;
    const row2Y = barY + barH * 0.68;
    const itemWidth = 90 * this.dpr;
    const cellGap = 10 * this.dpr;
    const rowWidth = this.canvas.width;

    const row1 = [];
    const row2 = [{ tag: "", val: null, tagBold: false, valBold: false }];

    const cell = (row, tag, val, valColor, tagBold, valBold) => {
      row.push({ tag, val, valColor, tagBold: !!tagBold, valBold: !!valBold });
    };

    cell(row1, label, null, null, true);
    cell(row1, "开", kf ? kf(datum.open) : datum.open, isUp ? upColor : dnColor);
    cell(row1, "高", kf ? kf(datum.high) : datum.high, upColor);
    cell(row1, "低", kf ? kf(datum.low) : datum.low, dnColor);
    cell(row1, "收", kf ? kf(datum.latest) : datum.latest, isUp ? upColor : dnColor);
    if (datum.change_pct !== undefined && datum.change_pct !== null) {
      const v = cf
        ? cf(datum.change_pct)
        : (Number(datum.change_pct) >= 0 ? "+" : "") +
          datum.change_pct.toFixed(2) +
          "%";
      const isRise = Number(datum.change_pct) >= 0;
      cell(row1, "涨幅", v, isRise ? upColor : dnColor, false, true);
    }
    if (datum.amplitude_pct !== undefined && datum.amplitude_pct !== null) {
      const v = amf
        ? amf(datum.amplitude_pct)
        : datum.amplitude_pct.toFixed(2) + "%";
      cell(row1, "振幅", v, axisColor);
    }

    this.config.maList?.forEach((ma) => {
      if (
        super.isLegendItemVisible(ma.key) &&
        datum[ma.key] !== undefined
      ) {
        const color = this.config.colors[ma.key] || "#0000ff";
        const val = datum[ma.key];
        cell(row2, ma.name, kf ? kf(val) : val.toFixed(3), color);
      }
    });
    if (datum.share !== undefined && super.isLegendItemVisible("share")) {
      const v = sf ? sf(datum.share) : datum.share;
      cell(row2, "量", v, this.config.colors.share);
    }
    if (datum.amount !== undefined && super.isLegendItemVisible("amount")) {
      const v = af ? af(datum.amount) : datum.amount;
      cell(row2, "额", v, this.config.colors.amount);
    }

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
        if (c.val !== undefined && c.val !== null && c.val !== "") {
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

  // 获取图例项数据
  getLegendItems() {
    if (!(this.config.data?.length > 0)) return [];
    const legendX = 60 * this.dpr;
    const legendY = this.chartArea.infoBarY + this.infoBarHeight;
    const legendItems = [];
    // K线图例项
    legendItems.push({
      key: "kline",
      name: "K线图",
      x: legendX,
      y: legendY,
      visible: super.isLegendItemVisible("kline"),
      drawIcon: (x, y) => {
        if (super.isLegendItemVisible("kline")) {
          this.drawLegendColorBox(
            x,
            y - 6 * this.dpr,
            5 * this.dpr,
            10 * this.dpr,
            this.config.colors.rising
          );
          this.drawLegendColorBox(
            x + 5 * this.dpr,
            y - 6 * this.dpr,
            5 * this.dpr,
            10 * this.dpr,
            this.config.colors.falling
          );
        } else {
          this.drawLegendBorder(
            x,
            y - 6 * this.dpr,
            5 * this.dpr,
            10 * this.dpr,
            this.config.colors.hidden
          );
          this.drawLegendBorder(
            x + 5 * this.dpr,
            y - 6 * this.dpr,
            5 * this.dpr,
            10 * this.dpr,
            this.config.colors.hidden
          );
        }
      },
    });

    // 均线图例项
    this.config.maList?.forEach((config, index) => {
      legendItems.push({
        key: config.key,
        name: config.name,
        x: legendX + (index + 1) * 80 * this.dpr,
        y: legendY,
        visible: super.isLegendItemVisible(config.key),
        drawIcon: (itemX, itemY) => {
          const color = this.config.colors[config.key] || "#0000ff";
          this.drawLegendLine(
            itemX,
            itemY,
            itemX + 10 * this.dpr,
            itemY,
            color,
            2
          );
          this.drawLegendCircle(
            itemX + 5 * this.dpr,
            itemY,
            2 * this.dpr,
            color
          );
        },
      });
    });

    // 交易量图例项
    const maLength = this.config.maList?.length || 0;
    legendItems.push({
      key: "share",
      name: "交易量",
      x: legendX + (maLength + 1) * 80 * this.dpr,
      y: legendY,
      visible: super.isLegendItemVisible("share"),
      drawIcon: (itemX, itemY) => {
        this.drawLegendColorBox(
          itemX,
          itemY - 6 * this.dpr,
          10 * this.dpr,
          10 * this.dpr,
          this.config.colors.share
        );
      },
    });

    // 交易金额图例项
    legendItems.push({
      key: "amount",
      name: "交易金额",
      x: legendX + (maLength + 2) * 80 * this.dpr,
      y: legendY,
      visible: super.isLegendItemVisible("amount"),
      drawIcon: (itemX, itemY) => {
        this.drawLegendColorBox(
          itemX,
          itemY - 6 * this.dpr,
          10 * this.dpr,
          10 * this.dpr,
          this.config.colors.amount
        );
      },
    });

    return legendItems;
  }

  // 收集hover数据点
  collectHoverDataPoints(index) {
    const points = [];
    const data = this.config.data || [];
    const datum = data[index];

    if (!datum) return points;
    const kf = this.config.formatter?.kline;
    // 收集K线数据
    if (super.isLegendItemVisible("kline")) {
      points.push({
        seriesName: "开盘价",
        value: kf ? kf(datum.open) : datum.open,
        color: this.config.colors.rising,
      });
      points.push({
        seriesName: "最高价",
        value: kf ? kf(datum.high) : datum.high,
        color: this.config.colors.rising,
      });
      points.push({
        seriesName: "最低价",
        value: kf ? kf(datum.low) : datum.low,
        color: this.config.colors.falling,
      });
      points.push({
        seriesName: "收盘价",
        value: kf ? kf(datum.latest) : datum.latest,
        color: this.config.colors.falling,
      });
    }
    // 收集均线数据
    this.config.maList?.forEach((config) => {
      if (
        super.isLegendItemVisible(config.key) &&
        datum[config.key] !== undefined
      ) {
        const color = this.config.colors[config.key] || "#0000ff";
        points.push({
          seriesName: config.name,
          value: kf ? kf(datum[config.key]) : datum[config.key].toFixed(3),
          color: color,
        });
      }
    });
    // 收集交易量数据
    if (super.isLegendItemVisible("share") && datum.share !== undefined) {
      const sf = this.config.formatter?.share;
      points.push({
        seriesName: "交易量",
        value: sf ? sf(datum.share) : datum.share,
        color: this.config.colors.share,
      });
    }
    // 收集交易金额数据
    if (super.isLegendItemVisible("amount") && datum.amount !== undefined) {
      const af = this.config.formatter?.amount;
      points.push({
        seriesName: "交易金额",
        value: af ? af(datum.amount) : datum.amount,
        color: this.config.colors.amount,
      });
    }
    // 收集涨幅
    if (datum.change_pct !== undefined && datum.change_pct !== null) {
      const cf = this.config.formatter?.change;
      const v = cf ? cf(datum.change_pct) : datum.change_pct.toFixed(2) + '%';
      const isRise = Number(datum.change_pct) >= 0;
      points.push({
        seriesName: "涨幅",
        value: v,
        color: this.config.colors[isRise ? "rising" : "falling"],
      });
    }
    // 收集振幅
    if (datum.amplitude_pct !== undefined && datum.amplitude_pct !== null) {
      const amf = this.config.formatter?.amplitude;
      const v = amf ? amf(datum.amplitude_pct) : datum.amplitude_pct.toFixed(2) + '%';
      points.push({
        seriesName: "振幅",
        value: v,
        color: this.config.colors.axis,
      });
    }
    return points;
  }
}