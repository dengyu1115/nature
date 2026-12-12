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
    element.addEventListener("input", (e) => {
      this.setValue();
    });
    this.refreshReadOnly();
    this.refreshDisabled();
    this.refreshShow();
    this.refreshValue();
    return element;
  }

  setValue() {
    const value = this.element.value;
    if (this.props.type === "number") {
      this.value = value ? +value : null;
    } else {
      this.value = value;
    }
    this._write(this.data.value, this.value);
  }
}