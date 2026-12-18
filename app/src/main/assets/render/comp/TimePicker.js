import Base from "./Base.js";
import Pickerable from "./Pickerable.js";

export default class TimePicker extends Pickerable(Base) {
  get _placeholder() { return "请选择时间"; }
  get _iconHtml() { return "\u{1F556}"; }
  get _inputWidth() { return "calc(100% - 28px)"; }
  get _clearBtnExtra() { return { width: "12px" }; }
  get _iconExtra() { return { width: "16px" }; }
  get _pickerWidth() { return "250px"; }
  get _pickerPadding() { return "10px"; }

  selectTime() {
    this._select(this.formatTime({
      hours: this.hourPicker.getValue(),
      minutes: this.minutePicker.getValue(),
      seconds: this.secondPicker.getValue(),
    }));
  }

  createPicker() {
    const picker = this._createPickerContainer();

    const timeContainer = document.createElement("div");
    Object.assign(timeContainer.style, {
      display: "flex", justifyContent: "space-around",
      alignItems: "center", height: "120px",
    });
    timeContainer.append(
      (this.hourPicker = this._createNumberSelector(0, 23, "时")).container,
      (this.minutePicker = this._createNumberSelector(0, 59, "分")).container,
      (this.secondPicker = this._createNumberSelector(0, 59, "秒")).container,
    );

    const confirmBtn = document.createElement("button");
    confirmBtn.textContent = "确定";
    Object.assign(confirmBtn.style, {
      padding: "5px 15px", backgroundColor: "var(--color-primary)",
      color: "var(--color-bg)", border: "none",
      borderRadius: "4px", cursor: "pointer",
    });
    confirmBtn.addEventListener("click", (e) => { e.stopPropagation(); this.selectTime(); });

    const buttonBar = document.createElement("div");
    Object.assign(buttonBar.style, {
      display: "flex", justifyContent: "flex-end",
      marginTop: "10px", paddingTop: "10px",
      borderTop: "1px solid var(--color-border)",
    });
    buttonBar.appendChild(confirmBtn);

    picker.append(timeContainer, buttonBar);
    this.picker = picker;

    if (this.value) {
      const parts = this.parseTimeString(this.value);
      if (parts) {
        this.hourPicker.setValue(parts.hours);
        this.minutePicker.setValue(parts.minutes);
        this.secondPicker.setValue(parts.seconds);
      }
    }
  }

  _createNumberSelector(min, max, label) {
    const container = document.createElement("div");
    Object.assign(container.style, {
      display: "flex", flexDirection: "column", alignItems: "center",
    });
    const labelEl = document.createElement("div");
    labelEl.textContent = label;
    labelEl.style.marginBottom = "5px";
    labelEl.style.color = "var(--color-gray-666)";

    const display = document.createElement("div");
    display.textContent = min.toString().padStart(2, "0");
    Object.assign(display.style, {
      fontWeight: "bold", margin: "5px 0", minWidth: "40px",
      textAlign: "center", color: "var(--color-text)",
    });

    const mkBtn = (html, handler) => {
      const btn = document.createElement("button");
      btn.innerHTML = html;
      Object.assign(btn.style, {
        width: "24px", height: "24px",
        border: "1px solid var(--color-border)",
        backgroundColor: "var(--color-bg-soft)", cursor: "pointer",
      });
      btn.addEventListener("click", (e) => { e.stopPropagation(); handler(); });
      return btn;
    };

    let cur = min;
    const setValue = (v) => {
      cur = Math.max(min, Math.min(max, v));
      display.textContent = cur.toString().padStart(2, "0");
    };
    container.append(
      labelEl,
      mkBtn("&#9650;", () => setValue(cur + 1)),
      display,
      mkBtn("&#9660;", () => setValue(cur - 1)),
    );
    return { container, setValue, getValue: () => cur };
  }

  formatTime(t) {
    let f = this.props.timeFormat || "HH:mm:ss";
    f = f.replace(/HH/g, String(t.hours).padStart(2, "0")).replace(/H/g, t.hours);
    f = f.replace(/mm/g, String(t.minutes).padStart(2, "0")).replace(/m/g, t.minutes);
    f = f.replace(/ss/g, String(t.seconds).padStart(2, "0")).replace(/s/g, t.seconds);
    return f;
  }

  parseTimeString(s) {
    const parts = s.split(":");
    if (parts.length < 2) return null;
    return {
      hours: parseInt(parts[0], 10) || 0,
      minutes: parseInt(parts[1], 10) || 0,
      seconds: parseInt(parts[2], 10) || 0,
    };
  }
}