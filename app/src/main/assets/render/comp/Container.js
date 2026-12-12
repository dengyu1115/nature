import Base from "./Base.js";
import Showable from "./Showable.js";

export default class Container extends Showable(Base) {
  render() {
    const element = this.createElement("div");
    this.element = element;
    this.refreshShow();
    this.renderChildren(element);
    return element;
  }
}
