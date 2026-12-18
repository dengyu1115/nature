import Base from "./Base.js";
import Pickerable from "./Pickerable.js";

export default class DatePicker extends Pickerable(Base) {
  get _placeholder() { return "请选择日期"; }
  get _iconHtml() { return "📅"; }

  _afterRefreshValue() {
    const today = this.value ? this.parseDate(this.value) : new Date();
    this.year = today.getFullYear();
    this.month = today.getMonth();
  }

  _afterSelect() { this.renderCalendar(); }

  selectDate(year, month, day) {
    this._select(this.formatDate(new Date(year, month, day)));
  }

  createPicker() {
    const picker = this._createPickerContainer();

    const header = document.createElement("div");
    Object.assign(header.style, {
      display: "flex", justifyContent: "space-between",
      alignItems: "center", marginBottom: "10px",
    });

    this.monthText = document.createElement("span");
    this.monthText.style.fontWeight = "bold";
    const shift = (delta) => {
      this.month += delta;
      if (this.month < 0) { this.month = 11; this.year--; }
      if (this.month > 11) { this.month = 0; this.year++; }
    };
    header.append(
      this.createBtn("&lt;&lt;", () => { this.year--; }),
      this.createBtn("&lt;", () => shift(-1)),
      this.monthText,
      this.createBtn("&gt;", () => shift(1)),
      this.createBtn("&gt;&gt;", () => { this.year++; }),
    );

    const weekdays = document.createElement("div");
    Object.assign(weekdays.style, {
      display: "grid", gridTemplateColumns: "repeat(7, 1fr)",
      textAlign: "center", fontWeight: "bold", marginBottom: "5px",
    });
    ["日", "一", "二", "三", "四", "五", "六"].forEach((d) => {
      const el = document.createElement("div");
      el.textContent = d;
      el.style.color = "var(--color-text-secondary)";
      weekdays.appendChild(el);
    });

    this.dateGrid = document.createElement("div");
    Object.assign(this.dateGrid.style, {
      display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "2px",
    });

    picker.append(header, weekdays, this.dateGrid);
    this.picker = picker;
    this.renderCalendar();
  }

  createBtn(name, handle) {
    const btn = document.createElement("button");
    btn.innerHTML = name;
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      handle();
      this.renderCalendar();
    });
    return btn;
  }

  renderCalendar() {
    this.monthText.textContent = `${this.year}年${String(this.month + 1).padStart(2, "0")}月`;
    this.dateGrid.innerHTML = "";

    const firstDay = new Date(this.year, this.month, 1).getDay();
    const lastDay = new Date(this.year, this.month + 1, 0).getDate();
    const prevLastDay = new Date(this.year, this.month, 0).getDate();
    const sldDate = this.value ? this.parseDate(this.value) : new Date();
    const isCurMonth = (y, m, d) =>
      this.year === y && this.month === m && d === sldDate.getDate();

    const cell = (text, styles) => {
      const el = document.createElement("div");
      el.textContent = text;
      Object.assign(el.style, { padding: "5px", textAlign: "center", ...styles });
      return el;
    };

    for (let i = firstDay - 1; i >= 0; i--) {
      this.dateGrid.appendChild(cell(prevLastDay - i, {
        color: "var(--color-gray-ccc)", cursor: "default",
      }));
    }

    for (let d = 1; d <= lastDay; d++) {
      const el = cell(d, {
        cursor: "pointer", borderRadius: "4px", color: "var(--color-text)",
      });
      if (isCurMonth(this.year, this.month, d)) {
        Object.assign(el.style, {
          backgroundColor: "var(--color-primary)",
          color: "var(--color-bg)", fontWeight: "bold",
        });
      }
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        this.selectDate(this.year, this.month, d);
      });
      this.dateGrid.appendChild(el);
    }

    const remain = 42 - (firstDay + lastDay);
    for (let d = 1; d <= remain; d++) {
      this.dateGrid.appendChild(cell(d, {
        color: "var(--color-gray-ccc)", cursor: "default",
      }));
    }
  }

  formatDate(date) {
    let format = this.props.dateFormat || "yyyy-MM-dd";
    const y = date.getFullYear(), m = date.getMonth() + 1, d = date.getDate();
    format = format.replace(/yyyy/g, y).replace(/yy/g, String(y).slice(-2));
    format = format.replace(/MM/g, String(m).padStart(2, "0")).replace(/M/g, m);
    format = format.replace(/dd/g, String(d).padStart(2, "0")).replace(/d/g, d);
    return format;
  }

  parseDate(s) {
    const d = s.replace(/[^0-9]/g, "");
    return new Date(
      parseInt(d.substring(0, 4), 10),
      parseInt(d.substring(4, 6), 10) - 1,
      parseInt(d.substring(6, 8), 10),
    );
  }
}