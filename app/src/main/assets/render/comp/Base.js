import Reactive from "../../util/Reactive.js";

/**
 * 组件基类
 */

export default class Base {
  /**
   * 从 dataConfig 取值：优先 path → window.data，其次 dataConfig.data，最后 defaultValue
   */
  _read(config, defaultValue) {
    if (!config) return defaultValue;
    const path = config.path;
    if (path) return Reactive.get(window.data, path) ?? defaultValue;
    return config.data ?? defaultValue;
  }
  _write(config, value) {
    const path = config?.path;
    if (path) {
      Reactive.set(window.data, path, value, this);
    }
  }
  constructor(props, styles, events, data) {
    this.props = props || {};
    this.styles = styles || {};
    this.events = events || {};
    this.data = data || {};
    this.children = [];
    this._listeners = [];
    // 数据回调方法
    this.callbackMap = Object.values(this.data).reduce((map, i) => {
      if (i.path && i.callback) {
        map[i.path] = i.callback;
      }
      return map;
    }, {});
  }

  // 通用的元素创建方法
  createElement(tag) {
    const element = document.createElement(tag);
    this.setProps(element, this.props);
    this.setStyles(element, this.styles);
    this.rendered = true;
    return element;
  }

  // 应用通用属性
  setProps(element, props) {
    if (props.className) {
      element.className = props.className;
    }
    if (!element.className || element.className === "") {
      const tag = element.tagName.toLowerCase();
      element.className = "component " + tag;
    }
    // 处理ID
    if (props.id) {
      element.id = props.id;
    }
  }

  // 设置元素样式属性的通用方法
  setStyles(element, styles) {
    element.style.display = "grid";

    const styleProps = [
      "width",
      "height",
      "borderWidth",
      "borderColor",
      "borderStyle",
      "borderRadius",
      "overflow",
      "gridAutoFlow",
      "fontSize",
      "color",
      "backgroundColor",
      "fontWeight",
      "margin",
      "marginTop",
      "marginRight",
      "marginBottom",
      "marginLeft",
      "padding",
      "paddingTop",
      "paddingRight",
      "paddingBottom",
      "paddingLeft",
    ];

    styleProps.forEach((prop) => {
      if (styles[prop] !== undefined) {
        element.style[prop] = styles[prop];
      }
    });

    const alignH = styles.alignH || "start";
    const alignV = styles.alignV || "start";
    element.style.placeContent = alignV + " " + alignH;
  }

  // 通用的渲染子组件方法
  renderChildren(element) {
    this.children.forEach((child) => {
      element.appendChild(child.render());
    });
  }

  // 添加子组件
  addChild(child) {
    this.children.push(child);
    return this;
  }

  // 渲染方法（子类需要重写）
  render() {
    throw new Error("Render method must be implemented");
  }

  /**
   * 统一添加监听器，实例销毁时自动清理
   */
  _addListener(target, type, handler, options) {
    target.addEventListener(type, handler, options);
    this._listeners.push({ target, type, handler, options });
  }

  /**
   * 销毁组件：清理所有监听器 + 递归销毁子组件
   */
  destroy() {
    this._listeners.forEach(({ target, type, handler, options }) => {
      target.removeEventListener(type, handler, options);
    });
    this._listeners = [];
    this.children.forEach((child) => child.destroy?.());
  }

  /**
   * 刷新方法，用于数据刷新时候回调
   * @param {*} path 数据路径
   */
  refresh(path) {
    if (!this.rendered) {
      return;
    }
    const callback = this.callbackMap[path];
    if (callback && this[callback] && typeof this[callback] === "function") {
      this[callback]();
    }
  }
}