import EventUtil from "../../util/EventUtil.js";
import Reactive from "../../util/Reactive.js";
import Val from "../../util/Val.js";
import Base from "./Base.js";

/**
 * 表格组件
 * 用于渲染具有多级表头、固定行列、排序和虚拟滚动功能的表格
 */
export default class Table extends Base {
  onScroll = (event) => {
    const container = event.target;
    const scrollTop = container.scrollTop;
    const rowHeight = this.rowHeight;
    const newIndex = Math.floor(scrollTop / rowHeight);
    if (newIndex === this.startIndex) {
      return;
    }
    const dataLength = this.rows.length;
    const cacheRows = 5;
    this.startIndex = Math.max(newIndex - cacheRows, 0);
    this.endIndex = Math.min(
      this.startIndex + this.bodyRows + cacheRows * 2,
      dataLength,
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

  /**
   * 构建表格结构
   */
  buildTableStructure() {
    this.table = document.createElement("table");
    this.table.style.display = "table";
    this.table.style.borderSpacing = "0";
    this.thead = document.createElement("thead");
    this.tbody = document.createElement("tbody");
    this.table.appendChild(this.thead);
    this.table.appendChild(this.tbody);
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

  /**
   * 更新列数据
   */
  updateColumns() {
    this.calcColWidth(this.props.columns);
    this.level = this.props.columns.reduce(
      (max, c) => Math.max(max, (c._childDepth || 0) + 1),
      0,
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
    const borderWidth = this.styles.borderWidth || "1px";
    const borderStyle = this.styles.borderStyle || "solid";
    const borderColor = this.styles.borderColor || "var(--color-border)";
    this.borderV = `${borderWidth} ${borderStyle} ${borderColor}`;
    this.columns = [];
    this.appendColumn(this.columns, this.props.columns, 0);
    if (!this.columns.length) {
      return;
    }
    const columns = this.columns[this.columns.length - 1];
    columns.forEach((col) => {
      col.clickFunc = EventUtil.compileAsync(
        col.click,
        ["value", "datum"],
        col.label + "点击",
      );
      col.formatFunc = EventUtil.compileNormal(
        col.format,
        ["value", "datum"],
        col.label + "格式化",
      );
    });
    this.calcSticky();
  }

  /**
   * 更新行数据
   */
  updateRows() {
    const rows = this.data.rows;
    if (rows?.path) {
      const data = Reactive.get(window.data, rows.path);
      this.rows = data || [];
    } else if (rows?.data) {
      this.rows = rows.data;
    } else {
      this.rows = [];
    }
    this.startIndex = 0;
    this.endIndex = Math.min(this.bodyRows, this.rows.length);
  }

  /**
   * 设置单元格边框样式
   * @param {HTMLElement} cell - 单元格元素
   * @param {boolean} firstRow - 是否为第一行
   * @param {boolean} firstCol - 是否为第一列
   */
  setBorderStyle(cell, firstRow, firstCol) {
    const v = this.borderV;
    if (firstRow) cell.style.borderTop = v;
    if (firstCol) cell.style.borderLeft = v;
    cell.style.borderBottom = v;
    cell.style.borderRight = v;
  }

  /**
   * 设置单元格通用样式
   * @param {HTMLElement} cell - 单元格元素
   * @param {Object} column - 列配置对象
   * @param {number} height - 元素高度
   */
  setCellCommonStyle(cell, column, height) {
    if (column.width) {
      const w = column.width;
      cell.style.width = w;
      cell.style.maxWidth = w;
      cell.style.minWidth = w;
    }
    cell.style.height = height + "px";
    cell.style.lineHeight = 1;
    cell.style.whiteSpace = "nowrap";
    cell.style.textOverflow = "ellipsis";
    cell.style.overflow = "hidden";
  }

  setCellContent(td, column, datum) {
    const prop = column.prop;
    if (this.bindingMap.has(prop)) {
      const buttons =
        Object.prototype.hasOwnProperty.call(datum, prop)
          ? (datum[prop] || "").split(",")
          : this.bindingMap.get(prop);
      (buttons || []).forEach((i) => {
        const button = this.buttonMap.get(i);
        if (!button) {
          return;
        }
        td.appendChild(this.createButton(button, datum));
      });
    } else {
      const func = column.formatFunc;
      if (func) {
        td.textContent = func.call(this, datum[prop], datum);
      } else {
        td.textContent = datum[prop];
      }
    }
  }

  setCellClick(td, column, datum) {
    const prop = column.prop;
    const func = column.clickFunc;
    if (!func) {
      return;
    }
    td.style.cursor = "pointer";
    td.addEventListener("click", (e) => {
      func.call(this, e, td, datum[prop], datum);
    });
  }

  /**
   * 设置单元格粘性定位
   * @param {HTMLElement} cell - 单元格元素
   * @param {string} prop - 定位属性 (top/bottom/left/right)
   * @param {string} value - 定位值
   */
  setCellSticky(cell, prop, value) {
    if (prop) {
      cell.style.position = "sticky";
      cell.style.zIndex = cell.tagName === "TH" ? "101" : "100";
      cell.style[prop] = value;
    }
  }

  /**
   * 递归添加列到指定层级
   * @param {Array} list - 列集合
   * @param {Array} columns - 当前列配置
   * @param {number} curr - 当前层级
   */
  appendColumn(list, columns, curr) {
    if (!(columns && columns.length > 0)) {
      return;
    }
    columns.forEach((col) => {
      const level = this.level - (col._childDepth || 0) - 1;
      for (let i = curr; i < level + 1; i++) {
        if (!list[i]) {
          list[i] = [];
        }
        list[i].push(col);
      }
      this.appendColumn(list, col.children, curr + 1);
    });
  }

  /**
   * 构建表头元素
   */
  updateThead() {
    this.thead.innerHTML = "";
    const level = this.level;
    for (let i = 0; i < level; i++) {
      const tr = document.createElement("tr");
      this.thead.appendChild(tr);
    }
    if (this.props.stickyHeader === "true") {
      this.thead.style.position = "sticky";
      this.thead.style.top = "0px";
      this.thead.style.zIndex = "101";
    }
    this.buildThs(this.props.columns, 0, 0, this.props.headerColor, level);
  }

  buildThs(columns, level, index, headerColor, maxLevel) {
    columns.forEach((column) => {
      const th = this.buildTh(column, level, index);
      th.style.backgroundColor = headerColor;
      if (column.children && column.children.length > 0) {
        this.buildThs(column.children, level + 1, index, headerColor, maxLevel);
      } else {
        const rowspan = maxLevel - level;
        if (rowspan > 1) {
          th.setAttribute("rowspan", rowspan);
        }
      }
      this.setCellSticky(th, column.sticky, column[column.sticky]);
      this.thead.children[level].appendChild(th);
      index++;
    });
  }

  /**
   * 构建数据单元格
   */
  updateTbody() {
    this.tbody.innerHTML = "";
    if (!this.rows || this.rows.length === 0) {
      return;
    }
    const rowHeight = this.rowHeight;
    const startIndex = this.startIndex;
    const endIndex = this.endIndex;
    const dataLength = this.rows.length;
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
        td.style.textAlign = column.alignTd;
        td.style.backgroundColor = bodyColor;
        this.setCellContent(td, column, datum);
        this.setCellSticky(td, column.sticky, column[column.sticky]);
        this.setCellClick(td, column, datum);
        tr.appendChild(td);
      });
      this.tbody.appendChild(tr);
    }
    if (endIndex < dataLength) {
      const tr = document.createElement("tr");
      tr.style.height = rowHeight * (dataLength - endIndex) + "px";
      this.tbody.appendChild(tr);
    }
  }

  /**
   * 构建表头单元格
   * @param {Object} column - 列配置
   * @param {number} level - 当前层级
   * @param {number} index - 列索引
   * @returns {HTMLTableCellElement} 表头单元格元素
   */
  buildTh(column, level, index) {
    const th = document.createElement("th");
    this.setBorderStyle(th, level === 0, index === 0);
    const colspan = column._colspan;
    if (colspan > 1) {
      th.setAttribute("colspan", colspan);
    }
    this.setCellCommonStyle(th, column, this.headerRh);
    th.textContent = column.label;
    th.style.textAlign = column.alignTh;
    this.addSort(column, th);
    return th;
  }

  /**
   * 计算列宽度
   * @param {Array} columns - 列配置数组
   */
  calcColWidth(columns) {
    if (!(columns && columns.length > 0)) {
      return;
    }
    columns.forEach((col) => {
      if (col.children && col.children.length > 0) {
        this.calcColWidth(col.children);
        let width = 0;
        col.children.forEach((i) => {
          width += i._w;
        });
        col.width = width + "px";
        col._colspan = col.children.reduce((s, c) => s + (c._colspan || 1), 0);
        col._childDepth = Math.max(...col.children.map((c) => (c._childDepth || 0) + 1));
      } else {
        col._colspan = 1;
        col._childDepth = 0;
      }
      col._w = parseFloat(Val.extract(col.width)[1]);
    });
  }

  /**
   * 计算粘性定位相关属性
   */
  calcSticky() {
    this.props.columns.forEach((col) => {
      this.calcColSticky(col.children, col.sticky);
    });
    this.columns.forEach((cols) => {
      let left = 0;
      for (let i = 0; i < cols.length; i++) {
        const col = cols[i];
        if (col.sticky === "left") {
          col.left = left + "px";
          left += col._w;
        }
      }
      let right = 0;
      for (let i = cols.length - 1; i >= 0; i--) {
        const col = cols[i];
        if (col.sticky === "right") {
          col.right = right + "px";
          right += col._w;
        }
      }
    });
  }

  /**
   * 递归设置子列的粘性定位属性
   * @param {Array} columns - 子列配置数组
   * @param {string} sticky - 粘性定位方向
   */
  calcColSticky(columns, sticky) {
    if (!(columns && columns.length > 0)) {
      return;
    }
    columns.forEach((col) => {
      col.sticky = sticky;
      this.calcColSticky(col.children, sticky);
    });
  }

  /**
   * 为可排序列添加排序功能
   * @param {Object} col - 列配置
   * @param {HTMLTableCellElement} th - 表头单元格元素
   */
  addSort(col, th) {
    if (col.sort !== "true") {
      return;
    }
    th.style.cursor = "pointer";
    th.addEventListener("click", () => {
      this.sort(col);
    });
  }

  /**
   * 对表格数据执行排序操作
   * @param {Object} col - 列配置
   */
  sort(col) {
    const props = [];
    this.collectSort(props, col);
    if (props.length === 0) {
      return;
    }
    col.sortOrder = col.sortOrder === "asc" ? "desc" : "asc";
    const mult = col.sortOrder === "asc" ? 1 : -1;
    this.rows.sort((a, b) => {
      for (let i = 0; i < props.length; i++) {
        const prop = props[i];
        const va = a[prop];
        const vb = b[prop];
        if (va == null) {
          return -1 * mult;
        }
        if (vb == null) {
          return 1 * mult;
        }
        if (va > vb) {
          return 1 * mult;
        }
        if (va < vb) {
          return -1 * mult;
        }
      }
      return 0;
    });
    this.updateTbody();
  }

  /**
   * 收集需要排序的字段
   * @param {Array} props - 字段名数组
   * @param {Object} col - 列配置
   */
  collectSort(props, col) {
    if (!(col.children && col.children.length > 0)) {
      props.push(col.prop);
    } else {
      col.children.forEach((child) => {
        this.collectSort(props, child);
      });
    }
  }

  buildBindingMap() {
    const bindings = this.props.bindings || [];
    const bindingMap = new Map();
    bindings.forEach((i) => {
      if (!i.prop || !i.buttons) {
        return;
      }
      bindingMap.set(i.prop, i.buttons.split(","));
    });
    return bindingMap;
  }

  buildButtonMap() {
    const buttons = this.props.buttons || [];
    const buttonMap = new Map();
    buttons.forEach((i) => {
      if (!i.prop) {
        return;
      }
      i.clickFunc = EventUtil.compileAsync(i.click, ["datum"]);
      buttonMap.set(i.prop, i);
    });
    return buttonMap;
  }

  createButton(button, datum) {
    const btn = document.createElement("button");
    btn.classList.add("component", "table-btn", button.style);
    btn.textContent = button.label;
    const func = button.clickFunc;
    if (func) {
      btn.addEventListener("click", (e) => {
        func.call(this, e, btn, datum);
      });
    }
    return btn;
  }
}