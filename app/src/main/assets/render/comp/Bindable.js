function camelCaseProp(name) {
  return "refresh" + name.charAt(0).toUpperCase() + name.slice(1);
}

function applyAutoRefresh(cls, autoRefresh) {
  Object.entries(autoRefresh).forEach(([prop, cfg]) => {
    const methodName = camelCaseProp(prop);
    if (cfg.type === "bool") {
      cls.prototype[methodName] = function () {
        this.refreshBoolProp(prop);
      };
    } else {
      cls.prototype[methodName] = function () {
        this.refreshProp(prop, cfg.domProp, cfg.defaultValue);
      };
    }
  });
}

export default (BaseClass, autoRefresh = {}) => {
  class BindableClass extends BaseClass {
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

    _bindAll() {
      if (typeof this.refreshShow === "function") this.refreshShow();
      Object.keys(autoRefresh).forEach((prop) => {
        const fn = this[camelCaseProp(prop)];
        if (typeof fn === "function") fn.call(this);
      });
    }
  }

  applyAutoRefresh(BindableClass, autoRefresh);

  return BindableClass;
};