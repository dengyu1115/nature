import EventUtil from "../../util/EventUtil.js";
import Showable from "./Showable.js";
import Popupable from "./Popupable.js";

export default (BaseClass) =>
  class extends Popupable(Showable(BaseClass)) {
    get _placeholder() { return "请选择"; }
    get _iconHtml() { return "?"; }
    get _inputWidth() { return "calc(100% - 24px)"; }
    get _clearBtnExtra() { return {}; }
    get _iconExtra() { return {}; }
    get _showDisplay() { return "flex"; }
    get _pickerWidth() { return "230px"; }
    get _pickerPadding() { return "5px"; }
    get _trigger() { return this.input; }

    render() {
      const element = this.createElement("div");
      this.element = element;
      Object.assign(element.style, { display: "flex", flexDirection: "row" });
      this.changeFunc = EventUtil.compileAsync(this.events.change);
      this._buildStructure();
      element.append(this.input, this.clearBtn, this.icon);
      this.refreshShow();
      this.refreshValue();
      return element;
    }

    refreshValue() {
      this.value = this._read(this.data.value, null);
      if (this.value) {
        this.input.value = this.value;
        this.clearBtn.style.display = "flex";
      } else {
        this.input.value = "";
        this.clearBtn.style.display = "none";
      }
      this._afterRefreshValue();
    }

    _afterRefreshValue() {}

    _buildStructure() {
      this.input = document.createElement("input");
      this.input.type = "text";
      this.input.placeholder = this._placeholder;
      this.input.readOnly = true;
      this.input.className = "component input";
      Object.assign(this.input.style, {
        flex: "1", width: this._inputWidth, height: "100%",
        backgroundColor: "var(--color-bg)", color: "var(--color-text)",
        border: "none", outline: "none", padding: "0 5px",
        boxSizing: "border-box", cursor: "pointer",
      });

      this.clearBtn = document.createElement("span");
      this.clearBtn.innerHTML = "×";
      Object.assign(this.clearBtn.style, {
        height: "100%", display: "none", alignItems: "center",
        justifyContent: "center", cursor: "pointer",
        color: "var(--color-text-placeholder)", ...this._clearBtnExtra,
      });

      this.icon = document.createElement("span");
      this.icon.innerHTML = this._iconHtml;
      Object.assign(this.icon.style, {
        height: "100%", display: "flex", alignItems: "center",
        justifyContent: "center", cursor: "pointer", ...this._iconExtra,
      });

      this.input.addEventListener("click", (e) => { e.stopPropagation(); this.openPopup(); });
      this.clearBtn.addEventListener("click", (e) => { e.stopPropagation(); this._clear(); });
      this.icon.addEventListener("click", (e) => { e.stopPropagation(); this.openPopup(); });
    }

    _buildPopup() {
      if (!this.picker) this.createPicker();
      return this.picker;
    }

    _createPickerContainer() {
      const picker = document.createElement("div");
      picker.classList.add("component");
      Object.assign(picker.style, {
        width: this._pickerWidth,
        backgroundColor: "var(--color-bg)",
        border: "1px solid var(--color-border)", borderRadius: "4px",
        boxShadow: "0 2px 10px rgba(0,0,0,0.1)",
        zIndex: "1000", padding: this._pickerPadding,
      });
      return picker;
    }

    _clear() {
      const changed = this.value !== null;
      this.value = null;
      this.input.value = "";
      this.clearBtn.style.display = "none";
      if (changed) {
        this.changeFunc?.call(this);
        this._write(this.data.value, this.value);
      }
    }

    _select(value) {
      const changed = this.value !== value;
      if (changed) {
        this.value = value;
        this.input.value = value;
        this.clearBtn.style.display = "flex";
        this.changeFunc?.call(this);
        this._write(this.data.value, this.value);
      }
      this._afterSelect();
      this.closePopup();
    }

    _afterSelect() {}
  };