export default (BaseClass) =>
  class extends BaseClass {
    get _showDisplay() {
      return "grid";
    }

    refreshShow() {
      const show = this._read(this.data.show);
      if (show !== undefined) {
        this.element.style.display = show ? this._showDisplay : "none";
      }
    }
  };