import Base from "./Base.js";
import Chartable from "./Chartable.js";

import Chart from "../../chart/KlineChart.js";

export default class KlineChart extends Chartable(Base) {
  get _chartClass() { return Chart; }

  render() {
    const element = this.createElement("canvas");
    this.element = element;
    this.config = {
      title: this.props.title,
      spacing: 20,
      scale: 1,
      transX: 0,
      formatter: {
        kline: this.buildFormatter(this.props.klineFormatter),
        share: this.buildFormatter(this.props.shareFormatter),
        amount: this.buildFormatter(this.props.amountFormatter),
        change: this.buildFormatter(this.props.changeFormatter),
        amplitude: this.buildFormatter(this.props.amplitudeFormatter),
      },
    };
    this.updateConfig();
    this.updateMaList();
    this.updateData();
    this.initChart();
    return element;
  }
}