import Val from "../../util/Val.js";
import Base from "./Base.js";

export default class TabHeader extends Base {
  render() {
    const element = this.createElement("div");
    this.element = element;
    element.classList.add(this.props.styleType || "classic");

    this.tabs = this.props.tabs || [];
    this.tabs.forEach((tab, index) => {
      const btn = document.createElement("button");
      btn.textContent = tab.label || "";
      if (tab.disabled === "true") btn.disabled = true;
      this._sizeTabBtn(btn);
      btn.addEventListener("click", () => {
        if (this.active !== index) {
          this.active = index;
          this.activeTab();
        }
      });
      element.appendChild(btn);
    });
    this.refreshActive();
    return element;
  }

  refreshActive() {
    this.active = this._read(this.data.active) || 0;
    this.activeTab();
  }

  activeTab() {
    Array.from(this.element.children).forEach((btn, idx) => {
      btn.classList.toggle("active", idx === this.active);
    });
    this._write(this.data.active, this.active);
  }

  _sizeTabBtn(btn) {
    const isCol = this.styles.gridAutoFlow === "column";
    const dim = isCol
      ? Val.extract(this.styles.width)?.[1]
      : Val.extract(this.styles.height)?.[1];
    if (!dim) return;
    const pct = parseFloat(dim) * 0.1 + "px";
    if (isCol) {
      btn.style.height = this.styles.height;
      btn.style.width = pct;
    } else {
      btn.style.width = this.styles.width;
      btn.style.height = pct;
    }
  }
}