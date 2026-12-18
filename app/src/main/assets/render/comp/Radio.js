import Base from "./Base.js";
import Optionable from "./Optionable.js";

export default class Radio extends Optionable(Base) {
  _inputType = "radio";
  _defaultValue = null;

  _getValue() { this.value = this.inputs.find((i) => i.checked)?.value; }
  _isChecked(input) { return this.value === input.value; }
}