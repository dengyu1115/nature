import Reactive from "../../util/Reactive.js";

export default class Base {
  _read(config, defaultValue) {
    if (!config) return defaultValue;
    const path = config.path;
    if (path) return Reactive.get(window.data, path) ?? defaultValue;
    return config.data ?? defaultValue;
  }

  _write(config, value) {
    const path = config?.path;
    if (path) Reactive.set(window.data, path, value, this);
  }

  constructor(props, styles, events, data) {
    this.props = props || {};
    this.styles = styles || {};
    this.events = events || {};
    this.data = data || {};
    this.children = [];
    this._listeners = [];
    this.callbackMap = {};
    Object.values(this.data).forEach((i) => {
      if (i.path && i.callback) this.callbackMap[i.path] = i.callback;
    });
  }

  createElement(tag) {
    const element = document.createElement(tag);
    this.setProps(element, this.props);
    this.setStyles(element, this.styles);
    this.rendered = true;
    return element;
  }

  setProps(element, props) {
    if (props.className) {
      element.className = props.className;
    } else {
      element.className = "component " + element.tagName.toLowerCase();
    }
    if (props.id) element.id = props.id;
  }

  setStyles(element, styles) {
    element.style.display = "grid";
    [
      "width", "height", "borderWidth", "borderColor", "borderStyle",
      "borderRadius", "overflow", "gridAutoFlow", "fontSize", "color",
      "backgroundColor", "fontWeight",
      "margin", "marginTop", "marginRight", "marginBottom", "marginLeft",
      "padding", "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
    ].forEach((prop) => {
      if (styles[prop] !== undefined) element.style[prop] = styles[prop];
    });
    const alignH = styles.alignH || "start";
    const alignV = styles.alignV || "start";
    element.style.placeContent = `${alignV} ${alignH}`;
  }

  renderChildren(element) {
    this.children.forEach((child) => element.appendChild(child.render()));
  }

  addChild(child) { this.children.push(child); return this; }

  render() { throw new Error("Render method must be implemented"); }

  _addListener(target, type, handler, options) {
    target.addEventListener(type, handler, options);
    this._listeners.push({ target, type, handler, options });
  }

  destroy() {
    this._listeners.forEach(({ target, type, handler, options }) => {
      target.removeEventListener(type, handler, options);
    });
    this._listeners = [];
    this.rendered = false;
    this.children.forEach((child) => child.destroy?.());
  }

  refresh(path) {
    if (!this.rendered) return;
    const cb = this.callbackMap[path];
    if (cb && typeof this[cb] === "function") this[cb]();
  }
}