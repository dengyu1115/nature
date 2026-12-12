import Base from "./Base.js";
import Chartable from "./Chartable.js";

import Chart from "../../chart/LineChart.js";
import Val from "../../util/Val.js";

export default class LineChart extends Chartable(Base) {
  get _chartClass() { return Chart; }

  render() {
    const element = this.createElement("canvas");
    this.element = element;
    this.config = {
      title: this.props.title,
      spacing: 40 * (window.devicePixelRatio || 1),
      scale: 1,
      transX: 0,
    };
    this.updateConfig();
    this.updateYIndices();
    this.updateLegends();
    this.updateData();
    this.initChart();
    return element;
  }

  getYAxisIndex(yAxis, prop) {
    for (const [k, v] of Object.entries(yAxis)) {
      const idx = v.findIndex((i) => i.id === prop);
      if (idx !== -1) {
        return { position: k, index: idx };
      }
    }
    return { position: "left", index: 0 };
  }

  getVal(val, defVal) {
    return val ? parseFloat(Val.extract(val)[1]) : defVal;
  }
}