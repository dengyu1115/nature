import Base from "./Base.js";
import Showable from "./Showable.js";

export default class Modal extends Showable(Base) {
  render() {
    const overlay = document.createElement("div");
    Object.assign(overlay.style, {
      position: "fixed",
      top: "0",
      left: "0",
      width: "100%",
      height: "100%",
      backgroundColor: "rgba(0, 0, 0, 0.3)",
      zIndex: "999",
      display: "block",
    });
    const element = this.createElement("div");
    Object.assign(element.style, {
      position: "fixed",
      top: "50%",
      left: "50%",
      transform: "translate(-50%, -50%)",
      zIndex: "1000",
    });
    overlay.appendChild(element);
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) {
        element.style.display = "none";
        overlay.style.display = "none";
        this._write(this.data.show, false);
      }
    });
    this.overlay = overlay;
    this.element = element;
    this.renderChildren(element);
    this.refreshShow();
    return overlay;
  }

  refreshShow() {
    const show = this._read(this.data.show, false);
    if (show) {
      this.element.style.display = "grid";
      this.overlay.style.display = "block";
    } else {
      this.element.style.display = "none";
      this.overlay.style.display = "none";
    }
  }
}