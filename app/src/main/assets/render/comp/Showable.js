export default (BaseClass) =>
  class extends BaseClass {
    refreshShow() {
      const show = this._read(this.data.show);
      if (show !== undefined) {
        this.element.style.display = show ? "grid" : "none";
      }
    }
  };