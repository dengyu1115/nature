export default (BaseClass) =>
  class extends BaseClass {
    refreshProp(propName, domProp, defaultValue) {
      const config = this.data[propName];
      if (config?.path) {
        this[propName] = this._read(config);
      } else {
        this[propName] =
          this.props[propName] != null ? this.props[propName] : defaultValue;
      }
      this.element[domProp || propName] = this[propName];
    }

    refreshBoolProp(propName) {
      const config = this.data[propName];
      if (config?.path) {
        this.element[propName] = this._read(config);
      } else {
        this.element[propName] = this.props[propName] === "true";
      }
    }
  };