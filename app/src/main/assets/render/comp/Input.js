import Base from "./Base.js";
import Bindable from "./Bindable.js";
import Showable from "./Showable.js";

export default class Input extends Bindable(Showable(Base), {
  readOnly: { type: "bool" },
  disabled: { type: "bool" },
  value: { type: "prop" },
}) {
  render() {
    const element = this.createElement("input");
    this.element = element;
    element.type = this.props.type;
    element.placeholder = this.props.placeholder;
    element.addEventListener("input", () => this.setValue());
    this._bindAll();
    return element;
  }

  setValue() {
    const v = this.element.value;
    this.value = this.props.type === "number" ? (v ? +v : null) : v;
    this._write(this.data.value, this.value);
  }
}