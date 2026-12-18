import Base from "./Base.js";

export default class TabBody extends Base {
  render() {
    const element = this.createElement("div");
    this.element = element;
    this.refreshActive();
    return element;
  }

  refreshActive() {
    this.active = this._read(this.data.active);
    this.element.innerHTML = "";
    const child = this.children[this.active];
    if (child) this.element.appendChild(child.render());
  }
}