import EventUtil from "../../util/EventUtil.js";
import Base from "./Base.js";

export default class Select extends Base {
  get _isMultiple() {
    return this.props.multiple === "true";
  }
  get _isReadOnly() {
    return this.props.readOnly === "true";
  }

  render() {
    const container = this.createElement("div");
    Object.assign(container.style, {
      display: "block",
      overflow: "visible",
    });
    this.changeFunc = EventUtil.compileAsync(this.events.change);
    this.buildStructure();
    container.append(this.selector, this.dropdown);
    this.refreshOptions();
    return container;
  }

  buildStructure() {
    this.selector = document.createElement("div");
    this.text = document.createElement("span");
    this.clearBtn = document.createElement("span");
    this.clearBtn.innerHTML = "×";
    this.clearBtn.style.display = "none";
    this.arrow = document.createElement("span");
    this.arrow.innerHTML = "^";
    this.dropdown = document.createElement("div");
    this.opList = document.createElement("ul");
    this.selector.append(this.text, this.clearBtn, this.arrow);
    this.dropdown.append(this.opList);
    this.text.textContent = this.opList.placeholder;
    Object.assign(this.selector.style, {
      display: "flex",
      alignItems: "center",
      height: "100%",
      justifyContent: "space-between",
      cursor: "pointer",
    });
    Object.assign(this.text.style, {
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap",
      flex: "1",
      textAlign: "center",
    });
    Object.assign(this.clearBtn.style, {
      color: "var(--color-text-placeholder)",
      cursor: "pointer",
      fontWeight: "bold",
      display: "none",
    });
    Object.assign(this.arrow.style, {
      color: "var(--color-text-strong)",
      transform: "rotate(180deg)",
    });
    Object.assign(this.dropdown.style, {
      position: "fixed",
      width: this.styles.width,
      transform: `translateX(-${this.styles.borderWidth || "1px"})`,
      overflowY: "auto",
      border: `${this.styles.borderWidth || "1px"} ${this.styles.borderStyle || "solid"} ${this.styles.borderColor || "var(--color-border)"}`,
      borderTop: "none",
      maxHeight: "100px",
      borderRadius: "0 0 4px 4px",
      zIndex: "1000",
      boxSizing: "border-box",
      display: "none",
    });
    Object.assign(this.opList.style, {
      listStyle: "none",
      margin: "0",
      padding: "0",
    });
    this.selector.addEventListener("click", (e) => {
      e.stopPropagation();
      if (this._isReadOnly) {
        return;
      }
      this.toggle();
    });
    this.clearBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (this._isReadOnly) {
        return;
      }
      this.clearValue();
    });
    this._addListener(document, "click", () => {
      this.close();
    });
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

  refreshReadOnly() {
    const val = this._read(this.data.readOnly);
    if (val !== undefined) {
      this.props.readOnly = val ? "true" : "false";
    }
  }

  buildOptions() {
    this.opList.innerHTML = "";
    const last = this.options.length - 1;
    this.options.forEach((item, index) => {
      const op = document.createElement("li");
      const value = item.value;
      const label = item.label;
      op.textContent = label;
      Object.assign(op.style, {
        borderBottom: index < last ? "1px solid var(--color-border)" : "none",
        backgroundColor: "var(--color-bg)",
      });
      if (item.disabled !== "true") {
        op.style.cursor = "pointer";
        op.addEventListener("click", (e) => {
          e.stopPropagation();
          this.toggleValue(value);
          this.updateUI();
          this.toggleOption();
        });
      }
      this.opList.appendChild(op);
    });
  }

  toggle() {
    this.isOpen ? this.close() : this.open();
  }

  open() {
    this.isOpen = true;
    this.dropdown.style.display = "block";
    this.arrow.style.transform = "rotate(0deg)";
  }

  close() {
    this.isOpen = false;
    this.dropdown.style.display = "none";
    this.arrow.style.transform = "rotate(180deg)";
  }

  updateOptions() {
    const opts = this._read(this.data.options, this.props.options || []);
    this.options = opts || [];
  }

  updateValue() {
    const value = this._read(this.data.value);
    if (this._isMultiple) {
      this.value = value || [];
    } else {
      this.value = value != null ? [value] : [];
    }
  }

  toggleValue(value) {
    const val = this.value;
    const index = val.indexOf(value);
    if (index > -1) {
      val.splice(index, 1);
    } else {
      if (!this._isMultiple) {
        val.length = 0;
      }
      val.push(value);
    }
    const v = this._isMultiple ? val : val.length > 0 ? val[0] : null;
    this._write(this.data.value, v);
  }

  toggleOption() {
    if (!this._isMultiple) {
      this.close();
    }
    this._fireChange();
  }

  clearValue() {
    this.value = [];
    this._write(this.data.value, this._isMultiple ? [] : null);
    this.updateUI();
    this._fireChange();
  }

  _fireChange() {
    this.changeFunc?.call(this);
  }

  updateUI() {
    const options = this.options;
    const opList = this.opList.children;
    const values = new Set(this.value);
    for (let i = 0; i < options.length; i++) {
      const opt = options[i];
      const op = opList[i];
      if (values.has(opt.value)) {
        op.style.backgroundColor = "var(--color-highlight)";
      } else {
        op.style.backgroundColor = "var(--color-bg)";
      }
    }
    const labels = options
      .filter((i) => values.has(i.value))
      .map((i) => i.label);
    this.text.textContent = labels.length
      ? labels.join(",")
      : this.props.placeholder;

    this.clearBtn.style.display = labels.length ? "block" : "none";
  }
}