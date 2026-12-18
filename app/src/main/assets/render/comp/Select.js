import EventUtil from "../../util/EventUtil.js";
import Base from "./Base.js";
import OptionsMixin from "./OptionsMixin.js";
import Popupable from "./Popupable.js";

export default class Select extends OptionsMixin(Popupable(Base)) {
  get _isMultiple() {
    return this.props.multiple === "true";
  }
  get _isReadOnly() {
    return this.props.readOnly === "true";
  }
  get _trigger() {
    return this.selector;
  }

  render() {
    const container = this.createElement("div");
    Object.assign(container.style, { display: "block", overflow: "visible" });
    this.changeFunc = EventUtil.compileAsync(this.events.change);
    this._buildStructure();
    container.append(this.selector);
    this.refreshReadOnly();
    this.refreshOptions();
    return container;
  }

  _buildStructure() {
    const s = (el, styles) => Object.assign(el.style, styles);

    this.selector = document.createElement("div");
    this.text = document.createElement("span");
    this.clearBtn = document.createElement("span");
    this.clearBtn.innerHTML = "×";
    this.arrow = document.createElement("span");
    this.arrow.innerHTML = "^";
    this.dropdown = document.createElement("div");
    this.opList = document.createElement("ul");

    this.selector.append(this.text, this.clearBtn, this.arrow);
    this.dropdown.append(this.opList);
    this.text.textContent = this.props.placeholder;

    s(this.selector, {
      display: "flex", alignItems: "center", height: "100%",
      justifyContent: "space-between", cursor: "pointer",
    });
    s(this.text, {
      overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
      flex: "1", textAlign: "center",
    });
    s(this.clearBtn, {
      color: "var(--color-text-placeholder)", cursor: "pointer",
      fontWeight: "bold", display: "none",
    });
    s(this.arrow, {
      color: "var(--color-text-strong)", transform: "rotate(180deg)",
    });
    s(this.dropdown, {
      position: "fixed", width: this.styles.width,
      overflowY: "auto",
      border: `${this.styles.borderWidth || "1px"} ${this.styles.borderStyle || "solid"} ${this.styles.borderColor || "var(--color-border)"}`,
      borderTop: "none", maxHeight: "100px", borderRadius: "0 0 4px 4px",
      zIndex: "1000", boxSizing: "border-box",
    });
    s(this.opList, { listStyle: "none", margin: "0", padding: "0" });

    this.selector.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!this._isReadOnly) this.togglePopup();
    });
    this.clearBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!this._isReadOnly) this.clearValue();
    });
  }

  _buildPopup() {
    return this.dropdown;
  }

  closePopup() {
    super.closePopup();
    if (this.arrow) this.arrow.style.transform = "rotate(180deg)";
  }

  openPopup() {
    super.openPopup();
    if (this.arrow) this.arrow.style.transform = "rotate(0deg)";
  }

  refreshReadOnly() {
    const val = this._read(this.data.readOnly);
    if (val !== undefined) {
      this.props.readOnly = val ? "true" : "false";
    }
    const readonly = this._isReadOnly;
    this.selector.style.cursor = readonly ? "not-allowed" : "pointer";
    if (readonly) this.clearBtn.style.display = "none";
  }

  buildOptions() {
    this.opList.innerHTML = "";
    this.options.forEach((item, index) => {
      const op = document.createElement("li");
      op.textContent = item.label;
      Object.assign(op.style, {
        borderBottom: index < this.options.length - 1 ? "1px solid var(--color-border)" : "none",
        backgroundColor: "var(--color-bg)",
      });
      if (item.disabled !== "true") {
        op.style.cursor = "pointer";
        op.addEventListener("click", (e) => {
          e.stopPropagation();
          this.toggleValue(item.value);
          this.updateUI();
          this.toggleOption();
        });
      }
      this.opList.appendChild(op);
    });
  }

  updateValue() {
    const value = this._read(this.data.value);
    this.value = this._isMultiple ? (value || []) : (value != null ? [value] : []);
  }

  toggleValue(value) {
    const val = this.value;
    const index = val.indexOf(value);
    if (index > -1) {
      val.splice(index, 1);
    } else {
      if (!this._isMultiple) val.length = 0;
      val.push(value);
    }
    this._write(this.data.value, this._isMultiple ? val : val[0] ?? null);
  }

  toggleOption() {
    if (!this._isMultiple) this.closePopup();
    this.changeFunc?.call(this);
  }

  clearValue() {
    if (this._isReadOnly) return;
    this.value = [];
    this._write(this.data.value, this._isMultiple ? [] : null);
    this.updateUI();
    this.changeFunc?.call(this);
  }

  updateUI() {
    const values = new Set(this.value);
    this.options.forEach((opt, i) => {
      const op = this.opList.children[i];
      op.style.backgroundColor = values.has(opt.value) ? "var(--color-highlight)" : "var(--color-bg)";
    });
    const labels = this.options.filter((i) => values.has(i.value)).map((i) => i.label);
    this.text.textContent = labels.length ? labels.join(",") : this.props.placeholder;
    this.clearBtn.style.display = labels.length ? "flex" : "none";
  }
}