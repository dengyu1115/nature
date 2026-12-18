export default (BaseClass) => class extends BaseClass {
  get _popupPlacement() { return "bottom"; }
  get _popupCloseOnEsc() { return false; }
  get _trigger() { throw new Error("Popupable 子类必须提供 _trigger getter"); }

  openPopup() {
    if (this._isPopupOpen) return;
    if (!this._popup) this._popup = this._buildPopup();
    document.body.appendChild(this._popup);
    this._positionPopup();
    this._addListener(document, "click", this._onOutsideClick);
    if (this._popupCloseOnEsc) this._addListener(document, "keydown", this._onEsc);
    this._isPopupOpen = true;
  }

  closePopup() {
    if (this._popup?.parentNode) this._popup.remove();
    this._isPopupOpen = false;
  }

  togglePopup() {
    this._isPopupOpen ? this.closePopup() : this.openPopup();
  }

  _onOutsideClick = (e) => {
    if (this._popup && !this._popup.contains(e.target) && !this._trigger.contains(e.target)) {
      this.closePopup();
    }
  }

  _onEsc = (e) => {
    if (e.key === "Escape") this.closePopup();
  }

  _positionPopup() {
    const rect = this._trigger.getBoundingClientRect();
    const top = this._popupPlacement === "top"
      ? rect.top - this._popup.offsetHeight
      : rect.bottom;
    Object.assign(this._popup.style, {
      position: "fixed",
      top: top + "px",
      left: rect.left + "px",
    });
  }

  destroy() {
    this.closePopup();
    super.destroy();
  }
};