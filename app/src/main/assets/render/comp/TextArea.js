import Base from "./Base.js";
import Bindable from "./Bindable.js";
import Showable from "./Showable.js";

export default class TextArea extends Bindable(Showable(Base), {
  readOnly: { type: "bool" },
  disabled: { type: "bool" },
  value: { type: "prop" },
}) {
  render() {
    const element = this.createElement("textarea");
    this.element = element;
    element.placeholder = this.props.placeholder;
    element.rows = this.props.rows;
    element.cols = this.props.cols;
    if (this.props.maxlength != null && this.props.maxlength !== "") {
      element.maxLength = this.props.maxlength;
    }
    if (this.props.minlength != null && this.props.minlength !== "") {
      element.minLength = this.props.minlength;
    }
    element.addEventListener("input", () => this.setValue());
    element.addEventListener("change", () => this.setValue());
    this._bindAll();
    return element;
  }

  setValue() {
    this.value = this.element.value;
    this._write(this.data.value, this.value);
  }
}