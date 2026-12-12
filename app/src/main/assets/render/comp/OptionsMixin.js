export default (BaseClass) =>
  class extends BaseClass {
    refreshOptions() {
      this.updateOptions();
      this.buildOptions();
      this.refreshValue();
    }

    refreshValue() {
      this.updateValue();
      this.updateUI();
    }

    updateOptions() {
      this.options = this._read(this.data.options, this.props.options || []);
    }

    updateValue() {
      this.value = this._read(this.data.value);
    }

    buildOptions() {
      throw new Error('Must implement buildOptions');
    }

    updateUI() {
      throw new Error('Must implement updateUI');
    }
  };
