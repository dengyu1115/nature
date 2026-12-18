import EventUtil from "../../util/EventUtil.js";
import Val from "../../util/Val.js";
import Base from "./Base.js";

export default class Table extends Base {
  onScroll = (event) => {
    const container = event.target;
    const rowHeight = this.rowHeight;
    const newIndex = Math.floor(container.scrollTop / rowHeight);
    if (newIndex === this.startIndex) return;
    const dataLength = this.rows.length;
    const cacheRows = 5;
    this.startIndex = Math.max(newIndex - cacheRows, 0);
    this.endIndex = Math.min(
      this.startIndex + this.bodyRows + cacheRows * 2, dataLength,
    );
    this.updateTbody();
  };

  render() {
    const element = this.createElement("div");
    this.element = element;
    element.style.gridAutoFlow = "column";
    element.style.border = "none";
    element.addEventListener("scroll", this.onScroll);
    this.buildTableStructure();
    element.appendChild(this.table);
    this.refreshTable();
    return element;
  }

  buildTableStructure() {
    this.table = document.createElement("table");
    Object.assign(this.table.style, { display: "table", borderSpacing: "0" });
    this.thead = document.createElement("thead");
    this.tbody = document.createElement("tbody");
    this.table.append(this.thead, this.tbody);
  }

  refreshTable() {
    this.updateColumns();
    this.updateThead();
    this.refreshTbody();
  }

  refreshTbody() {
    this.updateRows();
    this.element.scrollTop = 0;
    this.updateTbody();
  }

  updateColumns() {
    this.calcColWidth(this.props.columns);
    this.level = this.props.columns.reduce(
      (max, c) => Math.max(max, (c._childDepth || 0) + 1), 0,
    );
    this.bodyRows = parseInt(this.props.bodyRows);
    const rowCount = this.bodyRows + 1;
    const tableHeight = Val.extract(this.styles.height)[1];
    this.rowHeight = tableHeight / rowCount;
    this.headerRh = Val.extract(this.props.fontSize || "14px")[1];
    const headerHeight = this.headerRh * this.level + this.level + 1;
    if (headerHeight > this.rowHeight) {
      this.rowHeight = (tableHeight - headerHeight) / this.bodyRows;
    } else {
      this.headerRh = this.rowHeight / this.level;
    }
    this.buttonMap = this.buildButtonMap();
    this.bindingMap = this.buildBindingMap();
    const bw = this.styles.borderWidth || "1px";
    this.borderV = `${bw} ${this.styles.borderStyle || "solid"} ${this.styles.borderColor || "var(--color-border)"}`;
    this.columns = [];
    this.appendColumn(this.columns, this.props.columns, 0);
    if (!this.columns.length) return;
    const leaves = this.columns[this.columns.length - 1];
    leaves.forEach((col) => {
      col.clickFunc = EventUtil.compileAsync(col.click, ["value", "datum"]);
      col.formatFunc = EventUtil.compileNormal(col.format, ["value", "datum"]);
    });
    this.calcSticky();
  }

  updateRows() {
    this.rows = this._read(this.data.rows, this.props.rows) || [];
    this.startIndex = 0;
    this.endIndex = Math.min(this.bodyRows, this.rows.length);
  }

  setBorderStyle(cell, firstRow, firstCol) {
    const v = this.borderV;
    if (firstRow) cell.style.borderTop = v;
    if (firstCol) cell.style.borderLeft = v;
    cell.style.borderBottom = v;
    cell.style.borderRight = v;
  }

  setCellCommonStyle(cell, column, height) {
    if (column.width) {
      cell.style.cssText += `;width:${column.width};max-width:${column.width};min-width:${column.width}`;
    }
    Object.assign(cell.style, {
      height: height + "px", lineHeight: 1, whiteSpace: "nowrap",
      textOverflow: "ellipsis", overflow: "hidden",
    });
  }

  setCellContent(td, column, datum) {
    const prop = column.prop;
    if (this.bindingMap.has(prop)) {
      const buttons = datum[prop] !== undefined
        ? (datum[prop] || "").split(",")
        : this.bindingMap.get(prop);
      (buttons || []).forEach((i) => {
        const button = this.buttonMap.get(i);
        if (button) td.appendChild(this.createButton(button, datum));
      });
    } else {
      const func = column.formatFunc;
      td.textContent = func
        ? func.call(this, datum[prop], datum)
        : datum[prop];
    }
  }

  setCellClick(td, column, datum) {
    const func = column.clickFunc;
    if (!func) return;
    td.style.cursor = "pointer";
    td.addEventListener("click", (e) => {
      func.call(this, e, td, datum[column.prop], datum);
    });
  }

  setCellSticky(cell, prop, value) {
    if (!prop) return;
    cell.style.position = "sticky";
    cell.style.zIndex = cell.tagName === "TH" ? "101" : "100";
    cell.style[prop] = value;
  }

  appendColumn(list, columns, curr) {
    if (!columns?.length) return;
    columns.forEach((col) => {
      const level = this.level - (col._childDepth || 0) - 1;
      for (let i = curr; i < level + 1; i++) {
        if (!list[i]) list[i] = [];
        list[i].push(col);
      }
      this.appendColumn(list, col.children, curr + 1);
    });
  }

  updateThead() {
    this.thead.innerHTML = "";
    for (let i = 0; i < this.level; i++) {
      this.thead.appendChild(document.createElement("tr"));
    }
    if (this.props.stickyHeader === "true") {
      Object.assign(this.thead.style, { position: "sticky", top: "0px", zIndex: "101" });
    }
    this.buildThs(this.props.columns, 0, 0, this.props.headerColor);
  }

  buildThs(columns, level, colIndex, headerColor) {
    columns.forEach((column) => {
      const th = this.buildTh(column, level, colIndex);
      th.style.backgroundColor = headerColor;
      if (column.children?.length) {
        this.buildThs(column.children, level + 1, colIndex, headerColor);
      } else {
        const rowspan = this.level - level;
        if (rowspan > 1) th.setAttribute("rowspan", rowspan);
      }
      this.setCellSticky(th, column.sticky, column[column.sticky]);
      this.thead.children[level].appendChild(th);
      colIndex++;
    });
  }

  updateTbody() {
    this.tbody.innerHTML = "";
    if (!this.rows?.length) return;
    const rowHeight = this.rowHeight;
    const { startIndex, endIndex } = this;
    const bodyColor = this.props.bodyColor;
    const columns = this.columns[this.columns.length - 1];
    if (startIndex > 0) {
      const tr = document.createElement("tr");
      tr.style.height = rowHeight * startIndex + "px";
      this.tbody.appendChild(tr);
    }
    for (let i = startIndex; i < endIndex; i++) {
      const datum = this.rows[i];
      const tr = document.createElement("tr");
      columns.forEach((column, idxCol) => {
        const td = document.createElement("td");
        this.setBorderStyle(td, false, idxCol === 0);
        this.setCellCommonStyle(td, column, rowHeight);
        Object.assign(td.style, { textAlign: column.alignTd, backgroundColor: bodyColor });
        this.setCellContent(td, column, datum);
        this.setCellSticky(td, column.sticky, column[column.sticky]);
        this.setCellClick(td, column, datum);
        tr.appendChild(td);
      });
      this.tbody.appendChild(tr);
    }
    if (endIndex < this.rows.length) {
      const tr = document.createElement("tr");
      tr.style.height = rowHeight * (this.rows.length - endIndex) + "px";
      this.tbody.appendChild(tr);
    }
  }

  buildTh(column, level, index) {
    const th = document.createElement("th");
    this.setBorderStyle(th, level === 0, index === 0);
    const colspan = column._colspan;
    if (colspan > 1) th.setAttribute("colspan", colspan);
    this.setCellCommonStyle(th, column, this.headerRh);
    Object.assign(th.style, { textAlign: column.alignTh });
    th.textContent = column.label;
    this.addSort(column, th);
    return th;
  }

  calcColWidth(columns) {
    if (!columns?.length) return;
    columns.forEach((col) => {
      if (col.children?.length) {
        this.calcColWidth(col.children);
        col.width = col.children.reduce((s, c) => s + c._w, 0) + "px";
        col._colspan = col.children.reduce((s, c) => s + (c._colspan || 1), 0);
        col._childDepth = Math.max(...col.children.map((c) => (c._childDepth || 0) + 1));
      } else {
        col._colspan = 1;
        col._childDepth = 0;
      }
      col._w = parseFloat(Val.extract(col.width)[1]);
    });
  }

  calcSticky() {
    this.props.columns.forEach((col) => this.calcColSticky(col.children, col.sticky));
    this.columns.forEach((cols) => {
      let left = 0, right = 0;
      for (const col of cols) {
        if (col.sticky === "left") { col.left = left + "px"; left += col._w; }
      }
      for (let i = cols.length - 1; i >= 0; i--) {
        const col = cols[i];
        if (col.sticky === "right") { col.right = right + "px"; right += col._w; }
      }
    });
  }

  calcColSticky(columns, sticky) {
    if (!columns?.length) return;
    columns.forEach((col) => {
      col.sticky = sticky;
      this.calcColSticky(col.children, sticky);
    });
  }

  addSort(col, th) {
    if (col.sort !== "true") return;
    th.style.cursor = "pointer";
    th.addEventListener("click", () => this.sort(col));
  }

  sort(col) {
    const props = [];
    this.collectSort(props, col);
    if (!props.length) return;
    col.sortOrder = col.sortOrder === "asc" ? "desc" : "asc";
    const mult = col.sortOrder === "asc" ? 1 : -1;
    this.rows.sort((a, b) => {
      for (const prop of props) {
        const va = a[prop], vb = b[prop];
        if (va == null) return -1 * mult;
        if (vb == null) return 1 * mult;
        if (va !== vb) return (va > vb ? 1 : -1) * mult;
      }
      return 0;
    });
    this.updateTbody();
  }

  collectSort(props, col) {
    if (!col.children?.length) {
      props.push(col.prop);
    } else {
      col.children.forEach((child) => this.collectSort(props, child));
    }
  }

  buildBindingMap() {
    const map = new Map();
    (this.props.bindings || []).forEach((i) => {
      if (i.prop && i.buttons) map.set(i.prop, i.buttons.split(","));
    });
    return map;
  }

  buildButtonMap() {
    const map = new Map();
    (this.props.buttons || []).forEach((i) => {
      if (i.prop) {
        i.clickFunc = EventUtil.compileAsync(i.click, ["datum"]);
        map.set(i.prop, i);
      }
    });
    return map;
  }

  createButton(button, datum) {
    const btn = document.createElement("button");
    btn.classList.add("component", "table-btn", button.style);
    btn.textContent = button.label;
    const func = button.clickFunc;
    if (func) btn.addEventListener("click", (e) => func.call(this, e, btn, datum));
    return btn;
  }
}