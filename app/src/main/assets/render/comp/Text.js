import Base from "./Base.js";
import Bindable from "./Bindable.js";
import Showable from "./Showable.js";

export default class Text extends Bindable(Showable(Base), {
  text: { type: "prop", domProp: "textContent" },
}) {
  render() {
    const element = this.createElement(this.props.tag);
    this.element = element;
    this.refreshShow();
    this.refreshText();
    return element;
  }
}