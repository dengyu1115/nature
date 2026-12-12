import Val from "../../util/Val.js";

export default (BaseClass) =>
  class extends BaseClass {
    refreshConfig() {
      this.updateConfig();
      this.updateYIndices();
      this.updateLegends();
      this.updateMaList();
      this.updateData();
      this.initChart();
    }

    refreshData() {
      this.updateData();
      this.initChart();
    }

    refreshYIndices() {
      this.updateYIndices();
      this.updateLegends();
      this.initChart();
    }

    refreshSeries() {
      this.refreshYIndices();
    }

    refreshMaList() {
      this.updateMaList();
      this.initChart();
    }

    updateConfig() {
      const config = this._read(this.data.config);
      if (config) {
        this.config = { ...this.config, ...config };
      }
    }

    updateData() {
      const chart = this._read(this.data.data);
      if (chart) {
        this.config.data = chart.data || [];
        this.config.labels = chart.labels || [];
      } else {
        this.config.data = [];
        this.config.labels = [];
      }
    }

    updateYIndices() {
      const yIndices = this._read(this.data.yIndices, this.props.yIndices);
      if (!yIndices) return;
      this.config.yAxis = yIndices.reduce((map, i) => {
        if (map[i.position] == null) {
          map[i.position] = [];
        }
        map[i.position].push({
          id: i.prop,
          visible: true,
          label: i.title,
          unit: i.unit,
          width: this.getVal(i.width, 80),
          formatter: this.buildFormatter(i.formatter),
        });
        return map;
      }, {});
    }

    updateLegends() {
      const legends = this._read(this.data.legends, this.props.legends);
      if (!legends || !this.config.yAxis) return;
      this.config.series = legends.map((i) => {
        const yIndex = this.getYAxisIndex(this.config.yAxis, i.yIndex);
        return {
          prop: i.prop,
          name: i.label,
          type: i.type,
          yAxis: yIndex.position,
          yAxisIndex: yIndex.index,
          color: i.color,
          visible: true,
        };
      });
    }

    getVal(val, defVal) {
      return defVal;
    }

    getYAxisIndex(yAxis, prop) {
      return { position: "left", index: 0 };
    }

    updateMaList() {
      const maList = this._read(this.data.maList, this.props.maList);
      if (!maList) return;
      this.config.maList = maList.map((item) => ({
        key: item.prop,
        name: item.title,
        color: item.color,
      }));
    }

    buildFormatter(formatter) {
      if (!formatter) return null;
      return new Function(["value", "datum"], formatter);
    }

    initChart() {
      this.element.width = Val.extract(this.styles.width)[1];
      this.element.height = Val.extract(this.styles.height)[1];
      this._chart?.destroy?.();
      this._chart = new this._chartClass(this.element, this.config);
      this._chart.init();
    }
  };