import EventUtil from "../../util/EventUtil.js";

export default (BaseClass) =>
  class extends BaseClass {
    get _inputType() {
      throw new Error("Must implement _inputType");
    }
    get _defaultValue() {
      throw new Error("Must implement _defaultValue");
    }

    _getValue() {
      throw new Error("Must implement _getValue()");
    }
    _isChecked(input) {
      throw new Error("Must implement _isChecked()");
    }

    refreshOptions() {
      this.updateOptions();
      this.buildOptions();
      this.refreshValue();
    }

    refreshValue() {
      this.updateValue();
      this.updateUI();
    }

    updateOptions() {
      this.options = this._read(this.data.options, this.props.options || []);
    }

    updateValue() {
      this.value = this._read(this.data.value, this._defaultValue);
    }

    buildOptions() {
      this.container.innerHTML = "";
      this.inputs = [];
      this.options.forEach((option) => {
        const label = document.createElement("label");
        const input = document.createElement("input");
        input.type = this._inputType;
        input.value = option.value;
        input.disabled = option.disabled === "true";
        input.checked = option.checked === "true";
        if (this.props.name) {
          input.name = this.props.name;
        }
        input.addEventListener("input", () => {
          this._getValue();
          this._write(this.data.value, this.value);
          this.updateUI();
          if (this.events?.change) {
            const func = EventUtil.compileAsync(this.events.change);
            func?.call(this);
          }
        });
        label.appendChild(input);
        label.appendChild(document.createTextNode(option.label));
        this.container.appendChild(label);
        this.inputs.push(input);
      });
    }

    updateUI() {
      this.inputs.forEach((input) => {
        input.checked = this._isChecked(input);
      });
    }
  };